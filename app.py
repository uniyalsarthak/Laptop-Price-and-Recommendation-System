import os
import pickle

import numpy as np
import pandas as pd
from flask import Flask, jsonify, render_template, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")


def load_model(filename):
    with open(os.path.join(MODELS_DIR, filename), "rb") as model_file:
        return pickle.load(model_file)


# Models
xgb_model = load_model("laptop_price_predictor.pkl")
recommend_preprocessor = load_model("recommend_preprocessor.pkl")
knn = load_model("knn_model.pkl")
recommend_df = load_model("recommend_dataset.pkl")

# Dataset prices are stored in log space
recommend_df["Actual_Price"] = np.exp(recommend_df["Price"])

TYPE_DEFAULT = {
    "Apple": "Ultrabook",
    "Dell": "Notebook",
    "HP": "Notebook",
    "Lenovo": "Notebook",
    "Asus": "Notebook",
    "Acer": "Notebook",
    "MSI": "Gaming",
    "Toshiba": "Notebook",
    "Samsung": "Ultrabook",
    "Huawei": "Ultrabook",
    "LG": "Ultrabook",
}

FEATURE_COLUMNS = [
    "Company",
    "TypeName",
    "Ram",
    "Weight",
    "Touchscreen",
    "Ips",
    "Cpu Brand",
    "PPI",
    "SSD",
    "HDD",
    "Flash",
    "Hybrid",
    "Gpu Brand",
    "OS",
]

RECOMMENDATION_DEDUP_COLUMNS = [
    "Company",
    "TypeName",
    "Cpu Brand",
    "Ram",
    "SSD",
    "Gpu Brand",
    "OS",
]


def parse_specs(data):
    """Validate and convert the incoming JSON payload."""

    if not isinstance(data, dict):
        raise ValueError("Request body must be a JSON object.")

    company = str(data["company"])
    if company not in TYPE_DEFAULT:
        raise ValueError("Unsupported laptop brand.")

    resolution = str(data["resolution"])
    if "x" not in resolution:
        raise ValueError("Resolution must look like 1920x1080.")

    x_res, y_res = (int(part) for part in resolution.split("x", 1))

    inches = float(data["inches"])
    ram = int(data["ram"])
    ssd = int(data["ssd"])
    hdd = int(data["hdd"])
    weight = float(data["weight"])
    touchscreen = int(data["touchscreen"])
    ips = int(data["ips"])

    if inches <= 0 or weight <= 0 or ram <= 0:
        raise ValueError("Screen size, weight and RAM must be positive.")

    ppi = np.sqrt(x_res ** 2 + y_res ** 2) / inches

    return {
        "company": company,
        "typename": TYPE_DEFAULT[company],
        "ram": ram,
        "ssd": ssd,
        "hdd": hdd,
        "weight": weight,
        "touchscreen": touchscreen,
        "ips": ips,
        "cpu": str(data["cpu"]),
        "gpu": str(data["gpu"]),
        "os": str(data["os"]),
        "ppi": ppi,
    }


def build_feature_frame(specs):
    return pd.DataFrame([
        {
            "Company": specs["company"],
            "TypeName": specs["typename"],
            "Ram": specs["ram"],
            "Weight": specs["weight"],
            "Touchscreen": specs["touchscreen"],
            "Ips": specs["ips"],
            "Cpu Brand": specs["cpu"],
            "PPI": specs["ppi"],
            "SSD": specs["ssd"],
            "HDD": specs["hdd"],
            "Flash": 0,
            "Hybrid": 0,
            "Gpu Brand": specs["gpu"],
            "OS": specs["os"],
        }
    ])


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/predict", methods=["POST"])
def predict():
    try:
        specs = parse_specs(request.get_json(silent=True))
    except (KeyError, TypeError, ValueError) as error:
        return jsonify({"error": str(error) or "Invalid or incomplete configuration."}), 400

    try:
        user_df = build_feature_frame(specs)

        # Price prediction (the model predicts log price)
        log_price = float(xgb_model.predict(user_df)[0])
        predicted_price = int(round(np.exp(log_price)))

        # Find laptops in a similar price band with matching RAM / storage
        filtered_df = recommend_df[
            (recommend_df["Ram"] == specs["ram"])
            & (recommend_df["SSD"] == specs["ssd"])
            & (recommend_df["Actual_Price"] >= predicted_price - 5000)
            & (recommend_df["Actual_Price"] <= predicted_price + 5000)
        ].copy()

        filtered_df = filtered_df.drop_duplicates(subset=RECOMMENDATION_DEDUP_COLUMNS)

        # If the exact filters are too narrow, fall back to the full catalogue
        if len(filtered_df) < 5:
            filtered_df = recommend_df.copy()

        filtered_features = recommend_preprocessor.transform(filtered_df[FEATURE_COLUMNS])
        user_vector = recommend_preprocessor.transform(user_df)

        from sklearn.neighbors import NearestNeighbors

        knn_temp = NearestNeighbors(
            n_neighbors=min(4, len(filtered_df)),
            metric="cosine",
        )
        knn_temp.fit(filtered_features)

        distances, indices = knn_temp.kneighbors(user_vector)
        recommendations = filtered_df.iloc[indices[0]].copy()

        recommendations["Price"] = (
            np.exp(recommendations["Price"]).round().astype(int)
        )
        recommendations["Similarity"] = ((1 - distances[0]) * 100).round(2)

        result = []

        for _, row in recommendations.iterrows():
            result.append({
                "company": str(row["Company"]),
                "type": str(row["TypeName"]),
                "cpu": str(row["Cpu Brand"]),
                "ram": int(row["Ram"]),
                "ssd": int(row["SSD"]),
                "hdd": int(row["HDD"]),
                "gpu": str(row["Gpu Brand"]),
                "os": str(row["OS"]),
                "weight": round(float(row["Weight"]), 2),
                "touchscreen": bool(int(row["Touchscreen"])),
                "ips": bool(int(row["Ips"])),
                "ppi": int(round(float(row["PPI"]))),
                "price": int(row["Price"]),
                "similarity": float(row["Similarity"]),
            })

        return jsonify({
            "predicted_price": predicted_price,
            "recommendations": result,
        })

    except Exception:
        app.logger.exception("Prediction failed")
        return jsonify({
            "error": "The prediction service hit an unexpected error. Please try again."
        }), 500


if __name__ == "__main__":
    app.run(debug=True)

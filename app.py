from flask import Flask, render_template, request, jsonify
from flask_cors import CORS

import pickle
import pandas as pd
import numpy as np

app = Flask(__name__)
CORS(app)

# ===========================
# Load Models
# ===========================

xgb_model = pickle.load(open("models/laptop_price_predictor.pkl", "rb"))
recommend_preprocessor = pickle.load(open("models/recommend_preprocessor.pkl", "rb"))
knn = pickle.load(open("models/knn_model.pkl", "rb"))
recommend_df = pickle.load(open("models/recommend_dataset.pkl", "rb"))


# ===========================
# Home Page
# ===========================

@app.route("/")
def home():
    return render_template("index.html")


# ===========================
# Prediction API
# ===========================

@app.route("/predict", methods=["POST"])
def predict():

    data = request.json

    x_res, y_res = map(int, data["resolution"].split("x"))

    ppi = np.sqrt(x_res**2 + y_res**2) / float(data["inches"])

    user_df = pd.DataFrame([{

        "Company": data["company"],
        "TypeName": data["typename"],
        "Ram": int(data["ram"]),
        "Weight": float(data["weight"]),
        "Touchscreen": int(data["touchscreen"]),
        "Ips": int(data["ips"]),
        "Cpu Brand": data["cpu"],
        "PPI": ppi,
        "SSD": int(data["ssd"]),
        "HDD": int(data["hdd"]),
        "Flash": 0,
        "Hybrid": 0,
        "Gpu Brand": data["gpu"],
        "OS": data["os"]

    }])

    # -------------------------
    # Price Prediction
    # -------------------------

    # Price Prediction
    log_price = float(xgb_model.predict(user_df)[0])

    predicted_price = float(round(np.exp(log_price), 2))

    # -------------------------
    # Recommendation
    # -------------------------

    transformed = recommend_preprocessor.transform(user_df)

    distances, indices = knn.kneighbors(
        transformed,
        n_neighbors=5
    )

    recommendations = recommend_df.iloc[indices[0]].copy()

    recommendations["Price"] = np.exp(
        recommendations["Price"]
    ).round(2)

    recommendations["Similarity"] = (
        (1 - distances[0]) * 100
    ).round(2)

    result = []

    for _, row in recommendations.iterrows():

        result.append({

            "company": str(row["Company"]),
            "type": str(row["TypeName"]),
            "cpu": str(row["Cpu Brand"]),
            "ram": int(row["Ram"]),
            "ssd": int(row["SSD"]),
            "gpu": str(row["Gpu Brand"]),
            "os": str(row["OS"]),
            "price": float(row["Price"]),
            "similarity": float(row["Similarity"])

        })

    return jsonify({

        "predicted_price": predicted_price,
        "recommendations": result

    })


# ===========================
# Run Flask
# ===========================

if __name__ == "__main__":

    app.run(debug=True)
document.getElementById("predictBtn").addEventListener("click", function () {

    const data = {

        company: document.getElementById("company").value,
        typename: document.getElementById("typename").value,
        inches: document.getElementById("inches").value,
        resolution: document.getElementById("resolution").value,
        ram: document.getElementById("ram").value,
        ssd: document.getElementById("ssd").value,
        hdd: document.getElementById("hdd").value,
        weight: document.getElementById("weight").value,
        touchscreen: document.getElementById("touchscreen").value,
        ips: document.getElementById("ips").value,
        cpu: document.getElementById("cpu").value,
        gpu: document.getElementById("gpu").value,
        os: document.getElementById("os").value

    };

    fetch("/predict", {

        method: "POST",

        headers: {

            "Content-Type": "application/json"

        },

        body: JSON.stringify(data)

    })

    .then(response => response.json())

    .then(result => {

        document.getElementById("price").innerHTML =
            "₹ " + result.predicted_price;

        let html = "";

        result.recommendations.forEach(item => {

            html += `

            <div class="recommend-card">

                <h3>${item.company}</h3>

                <p><b>${item.type}</b></p>

                <p>${item.cpu}</p>

                <p>${item.ram} GB RAM</p>

                <p>${item.ssd} GB SSD</p>

                <p>${item.gpu}</p>

                <p>${item.os}</p>

                <h3>₹ ${item.price}</h3>

                <p class="similarity">
                    Similarity : ${item.similarity}%
                </p>

            </div>

            `;

        });

        document.getElementById("recommendations").innerHTML = html;

    });

});
const apiKey = "80938bf295f651c8f8b6d3315de680c7";

const cityEl = document.getElementById("city");
const tempEl = document.getElementById("temperature");
const conditionEl = document.getElementById("condition");
const humidityEl = document.getElementById("humidity");
const forecastEl = document.getElementById("forecast");
const dayEl = document.getElementById("day");

const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

navigator.geolocation.getCurrentPosition(
    async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;

        const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${apiKey}`;

        try {
            const res = await fetch(url);
            const data = await res.json();

            if (!data.list) throw new Error("No weather data");

            const current = data.list[0];

            const now = new Date();
            dayEl.innerText = `Today: ${days[now.getDay()]}`;
            tempEl.innerText = Math.round(current.main.temp);
            conditionEl.innerText = `Condition: ${current.weather[0].main}`;
            humidityEl.innerText = `Humidity: ${current.main.humidity}%`;
            cityEl.innerText = data.city.name;

            // Simulated daily forecast (every 24h)
            forecastEl.innerHTML = "";

            for (let i = 8; i < data.list.length && i <= 48; i += 8) {
                const d = new Date(data.list[i].dt * 1000);

                forecastEl.innerHTML += `
                    <div class="day-card">
                        <p>${days[d.getDay()]}</p>
                        <span>${Math.round(data.list[i].main.temp)}°C</span>
                    </div>
                `;
            }
        } catch (err) {
            cityEl.innerText = "Weather unavailable";
            console.error(err);
        }
    },
    () => {
        cityEl.innerText = "Location permission denied";
    }
);

const form = document.getElementById("searchForm");
const cityInput = document.getElementById("cityInput");
const statusEl = document.getElementById("status");

const placeTitle = document.getElementById("placeTitle");
const meta = document.getElementById("meta");
const tempNow = document.getElementById("tempNow");
const windNow = document.getElementById("windNow");
const humNow = document.getElementById("humNow");
const forecastEl = document.getElementById("forecast");
const recentEl = document.getElementById("recent");

const RECENT_KEY = "recentCities_v1";

function setStatus(msg){ statusEl.textContent = msg || ""; }

function saveRecent(city){
  const list = loadRecent();
  const cleaned = city.trim();
  const updated = [cleaned, ...list.filter(x => x.toLowerCase() !== cleaned.toLowerCase())].slice(0, 8);
  localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
  renderRecent();
}

function loadRecent(){
  try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; }
  catch { return []; }
}

function renderRecent(){
  const list = loadRecent();
  recentEl.innerHTML = "";
  if(list.length === 0){
    recentEl.textContent = "No recent searches yet.";
    return;
  }
  list.forEach(city => {
    const btn = document.createElement("button");
    btn.className = "chip";
    btn.textContent = city;
    btn.addEventListener("click", () => runSearch(city));
    recentEl.appendChild(btn);
  });
}

function weatherCodeToText(code){
  const map = {
    0:"Clear", 1:"Mainly clear", 2:"Partly cloudy", 3:"Overcast",
    45:"Fog", 48:"Depositing rime fog",
    51:"Light drizzle", 53:"Drizzle", 55:"Dense drizzle",
    61:"Slight rain", 63:"Rain", 65:"Heavy rain",
    71:"Slight snow", 73:"Snow", 75:"Heavy snow",
    80:"Rain showers", 81:"Showers", 82:"Violent showers",
    95:"Thunderstorm"
  };
  return map[code] || `Weather code ${code}`;
}

// 1) City -> lat/lon (Open-Meteo geocoding)
async function geocodeCity(city){
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const res = await fetch(url);
  if(!res.ok) throw new Error("Geocoding failed");
  const data = await res.json();
  if(!data.results || data.results.length === 0) throw new Error("City not found");
  const r = data.results[0];
  return {
    name: r.name,
    country: r.country,
    admin1: r.admin1,
    lat: r.latitude,
    lon: r.longitude,
    timezone: r.timezone
  };
}

// 2) Weather (Open-Meteo)
async function fetchWeather(lat, lon, timezone){
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code` +
    `&daily=temperature_2m_max,temperature_2m_min,weather_code` +
    `&timezone=${encodeURIComponent(timezone)}`;
  const res = await fetch(url);
  if(!res.ok) throw new Error("Weather request failed");
  return res.json();
}

function renderForecast(daily){
  forecastEl.innerHTML = "";
  const days = daily.time.slice(0, 5);
  for(let i=0; i<days.length; i++){
    const item = document.createElement("div");
    item.className = "forecastItem";

    const date = new Date(days[i]);
    const label = date.toLocaleDateString(undefined, { weekday:"short", month:"short", day:"numeric" });

    const min = Math.round(daily.temperature_2m_min[i]);
    const max = Math.round(daily.temperature_2m_max[i]);
    const code = daily.weather_code[i];

    item.innerHTML = `
      <div>${label}</div>
      <div class="muted">${weatherCodeToText(code)}</div>
      <div><strong>${max}°</strong> / ${min}°</div>
    `;
    forecastEl.appendChild(item);
  }
}

async function runSearch(city){
  try{
    setStatus("Searching...");
    const g = await geocodeCity(city);
    const w = await fetchWeather(g.lat, g.lon, g.timezone);

    placeTitle.textContent = `${g.name}${g.admin1 ? ", " + g.admin1 : ""}`;
    meta.textContent = `${g.country} • Timezone: ${g.timezone}`;

    const current = w.current;
    tempNow.textContent = `${Math.round(current.temperature_2m)}°C`;
    windNow.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
    humNow.textContent = `${Math.round(current.relative_humidity_2m)}%`;

    renderForecast(w.daily);

    setStatus(`✅ ${weatherCodeToText(current.weather_code)} (updated)`);
    saveRecent(city);
  }catch(err){
    setStatus(`❌ ${err.message}`);
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const city = cityInput.value.trim();
  if(!city) return;
  runSearch(city);
});

renderRecent();

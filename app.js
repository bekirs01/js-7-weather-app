const latitudeInput = document.querySelector("#latitude");
const longitudeInput = document.querySelector("#longitude");
const formError = document.querySelector("#form-error");
const cardsElement = document.querySelector("#cards");

const WEATHER_BY_CODE = {
  0: ["Ясно", "images/sun.svg"],
  1: ["Преимущественно ясно", "images/partly-cloudy.svg"],
  2: ["Переменная облачность", "images/partly-cloudy.svg"],
  3: ["Пасмурно", "images/cloud.svg"],
  45: ["Туман", "images/fog.svg"],
  48: ["Туман с изморозью", "images/fog.svg"],
  51: ["Слабая морось", "images/rain.svg"],
  53: ["Морось", "images/rain.svg"],
  55: ["Сильная морось", "images/rain.svg"],
  56: ["Слабая ледяная морось", "images/rain.svg"],
  57: ["Ледяная морось", "images/rain.svg"],
  61: ["Небольшой дождь", "images/rain.svg"],
  63: ["Дождь", "images/rain.svg"],
  65: ["Сильный дождь", "images/rain.svg"],
  66: ["Слабый ледяной дождь", "images/rain.svg"],
  67: ["Ледяной дождь", "images/rain.svg"],
  71: ["Небольшой снег", "images/snow.svg"],
  73: ["Снег", "images/snow.svg"],
  75: ["Сильный снег", "images/snow.svg"],
  77: ["Снежные зёрна", "images/snow.svg"],
  80: ["Слабый ливень", "images/rain.svg"],
  81: ["Ливень", "images/rain.svg"],
  82: ["Сильный ливень", "images/rain.svg"],
  85: ["Слабый снегопад", "images/snow.svg"],
  86: ["Сильный снегопад", "images/snow.svg"],
  95: ["Гроза", "images/storm.svg"],
  96: ["Гроза с градом", "images/storm.svg"],
  99: ["Сильная гроза с градом", "images/storm.svg"]
};

document.querySelector("#weather-form").addEventListener("submit", handleSubmit);
latitudeInput.addEventListener("input", clearFormError);
longitudeInput.addEventListener("input", clearFormError);

async function handleSubmit(event) {
  event.preventDefault();
  const parsed = readCoordinates();
  if (parsed.error) {
    showFormError(parsed.error);
    return;
  }
  clearFormError();
  const card = appendLoadingCard(parsed.latitude, parsed.longitude);
  await fillCard(card, parsed.latitude, parsed.longitude);
}

function readCoordinates() {
  const latitudeRaw = latitudeInput.value.trim();
  const longitudeRaw = longitudeInput.value.trim();
  if (!latitudeRaw && !longitudeRaw) {
    return { error: "Введите широту и долготу." };
  }
  const latitude = parseCoordinate(latitudeRaw, "Широта", -90, 90);
  if (latitude.error) return latitude;
  const longitude = parseCoordinate(longitudeRaw, "Долгота", -180, 180);
  if (longitude.error) return longitude;
  return { latitude: latitude.value, longitude: longitude.value };
}

function parseCoordinate(rawValue, label, minimum, maximum) {
  if (!rawValue) return { error: emptyMessage(label) };
  const normalized = normalizeDecimal(rawValue);
  if (!isPlainDecimal(normalized)) return { error: numberMessage(label) };
  const value = Number(normalized);
  if (value < minimum || value > maximum) {
    return { error: rangeMessage(label, minimum, maximum) };
  }
  return { value };
}

function normalizeDecimal(rawValue) {
  return rawValue.replaceAll("−", "-").replaceAll("–", "-").replaceAll(",", ".");
}

function isPlainDecimal(value) {
  return /^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value);
}

function emptyMessage(label) {
  if (label === "Широта") return "Введите широту.";
  return "Введите долготу.";
}

function numberMessage(label) {
  return `${label} должна быть числом. Допустимы точка и запятая.`;
}

function rangeMessage(label, minimum, maximum) {
  const from = formatBound(minimum);
  const to = formatBound(maximum);
  return `${label} должна быть в диапазоне от ${from} до ${to}.`;
}

function formatBound(value) {
  return String(value).replace("-", "−");
}

async function fillCard(card, latitude, longitude) {
  try {
    const weather = await fetchWeather(latitude, longitude);
    showWeather(card, weather);
  } catch (error) {
    showCardError(card);
  }
}

async function fetchWeather(latitude, longitude) {
  const response = await fetch(buildForecastUrl(latitude, longitude));
  if (!response.ok) throw new Error("Weather request failed");
  return normalizeWeather(await response.json(), latitude, longitude);
}

function buildForecastUrl(latitude, longitude) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,wind_speed_10m,weather_code",
    timezone: "auto",
    wind_speed_unit: "kmh"
  });
  return `https://api.open-meteo.com/v1/forecast?${params}`;
}

function normalizeWeather(data, latitude, longitude) {
  const current = data && data.current;
  if (!current || !Number.isFinite(current.temperature_2m)) {
    throw new Error("Weather response is incomplete");
  }
  return {
    latitude,
    longitude,
    temperature: current.temperature_2m,
    windSpeed: current.wind_speed_10m,
    weatherCode: current.weather_code,
    localTime: current.time,
    timezone: data.timezone
  };
}

function appendLoadingCard(latitude, longitude) {
  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = loadingMarkup(latitude, longitude);
  card.querySelector(".remove").addEventListener("click", () => removeCard(card));
  cardsElement.prepend(card);
  return card;
}

function loadingMarkup(latitude, longitude) {
  return `<div class="card-top">`
    + `<p class="coords">${formatCoordinates(latitude, longitude)}</p>`
    + `<button type="button" class="remove">Удалить</button>`
    + `</div>`
    + `<p class="status">Загрузка погоды…</p>`;
}

function removeCard(card) {
  card.remove();
}

function showWeather(card, weather) {
  const condition = describeWeather(weather.weatherCode);
  card.querySelector(".status").remove();
  const details = document.createElement("div");
  details.className = "details";
  details.innerHTML = weatherMarkup(weather, condition);
  card.append(details);
}

function describeWeather(code) {
  const entry = WEATHER_BY_CODE[code];
  if (!entry) return { label: "Без описания", image: "images/cloud.svg" };
  return { label: entry[0], image: entry[1] };
}

function weatherMarkup(weather, condition) {
  return [
    iconMarkup(condition),
    `<p class="temperature">${formatTemperature(weather.temperature)}</p>`,
    `<p class="detail">${escapeHtml(condition.label)}</p>`,
    `<p class="detail">Ветер: ${formatWind(weather.windSpeed)}</p>`,
    `<p class="detail">Местное время: ${formatLocalTime(weather.localTime)}</p>`,
    `<p class="detail">Часовой пояс: ${escapeHtml(weather.timezone || "—")}</p>`,
    mapMarkup(weather.latitude, weather.longitude)
  ].join("");
}

function iconMarkup(condition) {
  const label = escapeHtml(condition.label);
  return `<img class="weather-icon" src="${condition.image}" alt="${label}" width="96" height="96">`;
}

function formatTemperature(value) {
  return `${formatNumber(value)} °C`;
}

function formatWind(speed) {
  if (!Number.isFinite(speed)) return "нет данных";
  return `${formatNumber(speed)} км/ч`;
}

function formatNumber(value) {
  return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(value);
}

function formatLocalTime(isoLocal) {
  if (!isoLocal || !isoLocal.includes("T")) return "нет данных";
  const [date, time] = isoLocal.split("T");
  const [year, month, day] = date.split("-");
  return `${day}.${month}.${year}, ${time.slice(0, 5)}`;
}

function formatCoordinates(latitude, longitude) {
  const latitudeText = formatCoordinateValue(latitude);
  const longitudeText = formatCoordinateValue(longitude);
  return `Широта: ${latitudeText}, долгота: ${longitudeText}`;
}

function formatCoordinateValue(value) {
  return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 6 }).format(value);
}

function mapMarkup(latitude, longitude) {
  const src = buildMapEmbedUrl(latitude, longitude);
  const href = buildMapPageUrl(latitude, longitude);
  return `<iframe class="map" title="Карта OpenStreetMap" src="${src}"></iframe>`
    + `<p class="attribution"><a href="${href}" target="_blank" rel="noopener noreferrer">© Участники OpenStreetMap</a></p>`;
}

function buildMapEmbedUrl(latitude, longitude) {
  const bounds = mapBounds(latitude, longitude);
  const bbox = `${bounds.left},${bounds.bottom},${bounds.right},${bounds.top}`;
  const marker = `${roundCoordinate(latitude)},${roundCoordinate(longitude)}`;
  return "https://www.openstreetmap.org/export/embed.html?bbox="
    + `${bbox}&layer=mapnik&marker=${marker}`;
}

function mapBounds(latitude, longitude) {
  const pad = 0.08;
  return {
    left: roundCoordinate(clamp(longitude - pad, -180, 180)),
    bottom: roundCoordinate(clamp(latitude - pad, -90, 90)),
    right: roundCoordinate(clamp(longitude + pad, -180, 180)),
    top: roundCoordinate(clamp(latitude + pad, -90, 90))
  };
}

function roundCoordinate(value) {
  return Math.round(value * 1e6) / 1e6;
}

function buildMapPageUrl(latitude, longitude) {
  return "https://www.openstreetmap.org/"
    + `?mlat=${latitude}&mlon=${longitude}#map=12/${latitude}/${longitude}`;
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function showCardError(card) {
  const status = card.querySelector(".status");
  status.classList.add("error");
  status.textContent = "Не удалось получить данные о погоде. Проверьте подключение и повторите запрос.";
}

function showFormError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

function clearFormError() {
  formError.textContent = "";
  formError.hidden = true;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

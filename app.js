(function () {
  "use strict";

  const STORAGE_KEY = "odometer-log-v1";
  const TZ = "America/New_York";
  const MAX_DIGITS = 7;

  const PLACEHOLDER = "Location unavailable, tap to add";
  const EXPLAINER_KEY = "odometer-log-geo-explainer-seen";
  const HOTEL = "Tru by Hilton Indianapolis Lawrence, 5660 Lawrence Village Pkwy, Indianapolis, IN";
  // Looked up from OpenStreetMap for Tru by Hilton Indianapolis-Lawrence, 5660 Lawrence Village Parkway.
  const HOTEL_LAT = 39.8564695;
  const HOTEL_LNG = -86.0063746;
  const HOME = "Home, Napoleon, OH";

  const CARRYOVER = {
    id: "carryover-2026-12-07",
    kind: "carryover",
    datetime: "2026-12-07T12:00:00-05:00",
    odometer: null,
    carryMiles: 206,
    note: "Home (Napoleon OH) to Tru by Hilton Indianapolis Lawrence",
    flag: "Starting carry-over (no odometer reading)",
    dateOnly: true,
    fromText: HOME,
    fromLat: null,
    fromLng: null,
    toText: HOTEL,
    toLat: HOTEL_LAT,
    toLng: HOTEL_LNG,
    purpose: ""
  };

  // Phil's odometer on Dec 8, 2026 at 3:56 PM ET. Baseline: 0 miles from this reading.
  const BASELINE = {
    id: "baseline-2026-12-08-1556",
    kind: "odometer",
    datetime: "2026-12-08T15:56:00-05:00",
    odometer: 24612,
    note: "",
    flag: null,
    dateOnly: false,
    fromText: HOTEL,
    fromLat: HOTEL_LAT,
    fromLng: HOTEL_LNG,
    toText: HOTEL,
    toLat: HOTEL_LAT,
    toLng: HOTEL_LNG,
    purpose: ""
  };

  const els = {
    prompt: document.getElementById("prompt"),
    logView: document.getElementById("logView"),
    odoInput: document.getElementById("odoInput"),
    lastHint: document.getElementById("lastHint"),
    milesPreview: document.getElementById("milesPreview"),
    promptError: document.getElementById("promptError"),
    keypad: document.getElementById("keypad"),
    skipBtn: document.getElementById("skipBtn"),
    savePromptBtn: document.getElementById("savePromptBtn"),
    totalMiles: document.getElementById("totalMiles"),
    entryCount: document.getElementById("entryCount"),
    entryList: document.getElementById("entryList"),
    enterOdoBtn: document.getElementById("enterOdoBtn"),
    exportBtn: document.getElementById("exportBtn"),
    editOverlay: document.getElementById("editOverlay"),
    editOdoField: document.getElementById("editOdoField"),
    editOdoInput: document.getElementById("editOdoInput"),
    editMilesField: document.getElementById("editMilesField"),
    editMilesInput: document.getElementById("editMilesInput"),
    editDateInput: document.getElementById("editDateInput"),
    editTimeInput: document.getElementById("editTimeInput"),
    editNoteInput: document.getElementById("editNoteInput"),
    editError: document.getElementById("editError"),
    saveEditBtn: document.getElementById("saveEditBtn"),
    cancelEditBtn: document.getElementById("cancelEditBtn"),
    deleteOverlay: document.getElementById("deleteOverlay"),
    deleteDetail: document.getElementById("deleteDetail"),
    confirmDeleteBtn: document.getElementById("confirmDeleteBtn"),
    cancelDeleteBtn: document.getElementById("cancelDeleteBtn"),
    locStatus: document.getElementById("locStatus"),
    purposeInput: document.getElementById("purposeInput"),
    editFromInput: document.getElementById("editFromInput"),
    editToInput: document.getElementById("editToInput"),
    editPurposeInput: document.getElementById("editPurposeInput"),
    geoExplainer: document.getElementById("geoExplainer"),
    geoContinueBtn: document.getElementById("geoContinueBtn"),
    geoSkipBtn: document.getElementById("geoSkipBtn"),
    updateBanner: document.getElementById("updateBanner"),
    reloadUpdateBtn: document.getElementById("reloadUpdateBtn")
  };

  let state = loadState();
  let editingId = null;
  let pendingDeleteId = null;

  function defaultState() {
    return { entries: [Object.assign({}, CARRYOVER), Object.assign({}, BASELINE)] };
  }

  function hasText(value) {
    return typeof value === "string" && value.trim() !== "";
  }

  function migrateState(data) {
    let changed = false;
    const ordered = data.entries.slice().sort(function (a, b) {
      const diff = new Date(a.datetime) - new Date(b.datetime);
      if (diff !== 0) return diff;
      return String(a.id).localeCompare(String(b.id));
    });

    ordered.forEach(function (entry, index) {
      if (entry.purpose == null) {
        entry.purpose = "";
        changed = true;
      }
      if (entry.id === CARRYOVER.id) {
        if (!hasText(entry.fromText)) {
          entry.fromText = HOME;
          entry.fromLat = null;
          entry.fromLng = null;
          changed = true;
        }
        if (!hasText(entry.toText)) {
          entry.toText = HOTEL;
          entry.toLat = HOTEL_LAT;
          entry.toLng = HOTEL_LNG;
          changed = true;
        }
        return;
      }
      if (entry.id === BASELINE.id) {
        if (!hasText(entry.toText)) {
          entry.toText = HOTEL;
          entry.toLat = HOTEL_LAT;
          entry.toLng = HOTEL_LNG;
          changed = true;
        }
        if (!hasText(entry.fromText)) {
          entry.fromText = HOTEL;
          entry.fromLat = HOTEL_LAT;
          entry.fromLng = HOTEL_LNG;
          changed = true;
        }
        return;
      }
      if (!hasText(entry.toText)) {
        entry.toText = PLACEHOLDER;
        if (entry.toLat == null) entry.toLat = null;
        if (entry.toLng == null) entry.toLng = null;
        changed = true;
      }
      if (!hasText(entry.fromText)) {
        const prev = index > 0 ? ordered[index - 1] : null;
        if (prev && hasText(prev.toText)) {
          entry.fromText = prev.toText;
          entry.fromLat = prev.toLat == null ? null : prev.toLat;
          entry.fromLng = prev.toLng == null ? null : prev.toLng;
        } else {
          entry.fromText = PLACEHOLDER;
          entry.fromLat = null;
          entry.fromLng = null;
        }
        changed = true;
      }
    });
    return changed;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = defaultState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
        return fresh;
      }
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.entries)) return defaultState();
      if (migrateState(data)) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      }
      return data;
    } catch (err) {
      return defaultState();
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function uid() {
    return "o-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function digitsOnly(value) {
    return String(value == null ? "" : value).replace(/\D/g, "").slice(0, MAX_DIGITS);
  }

  function parseOdometer(value) {
    const digits = digitsOnly(value);
    if (!digits) return NaN;
    return Number(digits);
  }

  function formatNumber(n) {
    if (n == null || !Number.isFinite(n)) return "";
    const rounded = Math.round(n * 10) / 10;
    const whole = Math.trunc(Math.abs(rounded));
    const frac = Math.abs(rounded) - whole;
    const withCommas = whole.toLocaleString("en-US");
    const sign = rounded < 0 ? "-" : "";
    if (frac > 0) return sign + withCommas + "." + String(Math.round(frac * 10));
    return sign + withCommas;
  }

  function partsInTZ(iso) {
    const d = new Date(iso);
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    });
    const map = {};
    for (const part of fmt.formatToParts(d)) {
      if (part.type !== "literal") map[part.type] = part.value;
    }
    if (map.hour === "24") map.hour = "00";
    return map;
  }

  function formatEntryWhen(entry) {
    const p = partsInTZ(entry.datetime);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const date = months[Number(p.month) - 1] + " " + Number(p.day) + ", " + p.year;
    if (entry.dateOnly) return date;
    let hour = Number(p.hour);
    const ampm = hour >= 12 ? "PM" : "AM";
    hour = hour % 12;
    if (hour === 0) hour = 12;
    return date + " · " + hour + ":" + p.minute + " " + ampm;
  }

  function nowLocalParts() {
    return partsInTZ(new Date().toISOString());
  }

  function offsetForDate(year, month, day) {
    const probe = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    const offsetName = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ,
      timeZoneName: "shortOffset"
    }).formatToParts(probe).find(function (p) { return p.type === "timeZoneName"; });
    let offset = "-05:00";
    if (offsetName && offsetName.value) {
      const m = offsetName.value.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
      if (m) offset = m[1] + String(m[2]).padStart(2, "0") + ":" + (m[3] || "00");
    }
    return offset;
  }

  function isoFromLocalInputs(dateStr, timeStr) {
    const time = timeStr && timeStr.length ? timeStr : "12:00";
    const bits = dateStr.split("-").map(Number);
    const year = bits[0];
    const month = bits[1];
    const day = bits[2];
    const tbits = time.split(":").map(Number);
    const hour = tbits[0] || 0;
    const minute = tbits[1] || 0;
    const offset = offsetForDate(year, month, day);
    return (
      year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0") +
      "T" + String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0") + ":00" + offset
    );
  }

  function chronological(entries) {
    return entries.slice().sort(function (a, b) {
      const diff = new Date(a.datetime) - new Date(b.datetime);
      if (diff !== 0) return diff;
      return String(a.id).localeCompare(String(b.id));
    });
  }

  function isOdometerEntry(entry) {
    return entry && entry.kind !== "carryover" && entry.odometer != null && Number.isFinite(Number(entry.odometer));
  }

  function computedRows() {
    const ordered = chronological(state.entries);
    let prevOdo = null;
    return ordered.map(function (entry) {
      let miles = 0;
      let baseline = false;
      if (entry.kind === "carryover") {
        miles = Number(entry.carryMiles) || 0;
      } else if (isOdometerEntry(entry)) {
        const odo = Number(entry.odometer);
        if (prevOdo == null) {
          miles = 0;
          baseline = true;
        } else {
          miles = odo - prevOdo;
        }
        prevOdo = odo;
      }
      return { entry: entry, miles: miles, baseline: baseline };
    });
  }

  function totalWorkMiles() {
    return computedRows().reduce(function (sum, row) { return sum + row.miles; }, 0);
  }

  function lastOdometerEntry(excludeId) {
    const ordered = chronological(state.entries).filter(function (e) {
      return isOdometerEntry(e) && e.id !== excludeId;
    });
    return ordered.length ? ordered[ordered.length - 1] : null;
  }

  function neighborOdometers(id, datetime) {
    const ordered = chronological(state.entries).filter(isOdometerEntry);
    const stamp = new Date(datetime).getTime();
    let prev = null;
    let next = null;
    for (let i = 0; i < ordered.length; i++) {
      const e = ordered[i];
      if (e.id === id) continue;
      const t = new Date(e.datetime).getTime();
      if (t < stamp || (t === stamp && String(e.id) < String(id))) {
        prev = e;
      } else if (next == null) {
        next = e;
      }
    }
    return { prev: prev, next: next };
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isPlaceholder(text) {
    return !hasText(text) || text.trim() === PLACEHOLDER;
  }

  function mapsUrl(text, lat, lng) {
    if (lat != null && lng != null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
      return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(Number(lat) + "," + Number(lng));
    }
    if (!isPlaceholder(text)) {
      return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(text.trim());
    }
    return null;
  }

  function placeHtml(text, lat, lng, which) {
    const label = isPlaceholder(text) ? PLACEHOLDER : text.trim();
    const url = mapsUrl(text, lat, lng);
    if (isPlaceholder(text)) {
      return '<button class="place js-add-place" type="button" data-which="' + which + '">' + escapeHtml(label) + "</button>";
    }
    if (url) {
      return '<a class="place" href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(label) + "</a>";
    }
    return "<span>" + escapeHtml(label) + "</span>";
  }

  function routeHtml(entry) {
    return (
      '<div class="route">' +
        '<p class="route-line"><span class="route-label">From</span>' +
          placeHtml(entry.fromText, entry.fromLat, entry.fromLng, "from") +
        "</p>" +
        '<p class="route-line"><span class="route-label">To</span>' +
          placeHtml(entry.toText, entry.toLat, entry.toLng, "to") +
        "</p>" +
      "</div>"
    );
  }

  function renderLog() {
    const rows = computedRows();
    els.totalMiles.textContent = formatNumber(totalWorkMiles());
    const n = state.entries.length;
    els.entryCount.textContent = n === 1 ? "1 entry" : n + " entries";

    if (!rows.length) {
      els.entryList.innerHTML = '<p class="footer-note">No entries yet.</p>';
      return;
    }

    const newestFirst = rows.slice().reverse();
    els.entryList.innerHTML = newestFirst.map(function (row) {
      const e = row.entry;
      let right = "";
      let milesLine = "";
      if (e.kind === "carryover") {
        right = formatNumber(row.miles) + " mi";
        milesLine = "Counted in work miles · no odometer reading";
      } else {
        right = formatNumber(Number(e.odometer));
        if (row.baseline) milesLine = "Baseline · 0 mi";
        else milesLine = "+" + formatNumber(row.miles) + " mi since last reading";
      }
      return (
        '<article class="entry" data-id="' + escapeHtml(e.id) + '">' +
          '<div class="entry-top">' +
            '<p class="entry-date">' + escapeHtml(formatEntryWhen(e)) + "</p>" +
            '<p class="entry-odo">' + escapeHtml(right) + "</p>" +
          "</div>" +
          '<p class="entry-miles">' + escapeHtml(milesLine) + "</p>" +
          routeHtml(e) +
          (e.purpose ? '<p class="purpose-line">Purpose: ' + escapeHtml(e.purpose) + "</p>" : "") +
          (e.flag ? '<p class="entry-flag">' + escapeHtml(e.flag) + "</p>" : "") +
          (e.note ? '<p class="entry-note">' + escapeHtml(e.note) + "</p>" : "") +
          '<div class="entry-actions">' +
            '<button class="btn btn-secondary js-edit" type="button">Edit</button>' +
            '<button class="btn btn-ghost js-delete" type="button">Delete</button>' +
          "</div>" +
        "</article>"
      );
    }).join("");
  }

  function updatePromptHints() {
    const last = lastOdometerEntry(null);
    if (!last) {
      els.lastHint.textContent = "No odometer reading yet. This entry sets the baseline at 0 miles.";
      els.odoInput.placeholder = "";
    } else {
      const shown = formatNumber(Number(last.odometer));
      els.lastHint.textContent = "Last reading: " + shown;
      els.odoInput.placeholder = shown;
    }

    const typed = parseOdometer(els.odoInput.value);
    if (!Number.isFinite(typed)) {
      els.milesPreview.textContent = "";
      return;
    }
    if (!last) {
      els.milesPreview.textContent = "This will be the baseline · 0 mi";
      return;
    }
    const diff = typed - Number(last.odometer);
    if (diff < 0) {
      els.milesPreview.textContent = "";
      return;
    }
    if (diff === 0) {
      els.milesPreview.textContent = "Same as last reading · 0 mi";
      return;
    }
    els.milesPreview.textContent = "+" + formatNumber(diff) + " mi since last reading";
  }

  function setPromptValue(digits) {
    els.odoInput.value = digits;
    els.promptError.textContent = "";
    updatePromptHints();
  }


  let locationCapture = freshLocationCapture();
  let savingPrompt = false;

  function freshLocationCapture() {
    return {
      status: "idle",
      lat: null,
      lng: null,
      address: "",
      promise: null
    };
  }

  function setLocStatus(text) {
    if (els.locStatus) els.locStatus.textContent = text;
  }

  function explainerSeen() {
    try { return localStorage.getItem(EXPLAINER_KEY) === "1"; } catch (err) { return false; }
  }

  function markExplainerSeen() {
    try { localStorage.setItem(EXPLAINER_KEY, "1"); } catch (err) { /* ignore */ }
  }

  function permissionState() {
    if (!navigator.permissions || !navigator.permissions.query) return Promise.resolve("unknown");
    return navigator.permissions.query({ name: "geolocation" }).then(function (result) {
      return result.state;
    }).catch(function () { return "unknown"; });
  }

  let geocodeChain = Promise.resolve();
  function enqueueGeocode(task) {
    const run = geocodeChain.then(task, task);
    geocodeChain = run.catch(function () {});
    return run;
  }

  function stateAbbrev(address) {
    const iso = address && address["ISO3166-2-lvl4"];
    if (iso && /^US-[A-Z]{2}$/.test(iso)) return iso.slice(3);
    return (address && address.state) || "";
  }

  function shortFromNominatim(data) {
    const address = (data && data.address) || {};
    const name = data.name || address.tourism || address.amenity || address.shop || address.building || address.leisure || "";
    const street = [address.house_number, address.road].filter(Boolean).join(" ");
    const city = address.city || address.town || address.village || address.hamlet || address.municipality || "";
    const st = stateAbbrev(address);
    const parts = [];
    if (name && name !== street) parts.push(name);
    if (street) parts.push(street);
    if (city) parts.push(city);
    if (st) parts.push(st);
    if (parts.length) return parts.join(", ");
    if (data && data.display_name) {
      return data.display_name.split(",").slice(0, 3).map(function (x) { return x.trim(); }).join(", ");
    }
    return "";
  }

  function shortFromBigDataCloud(data) {
    const locality = data.locality || data.city || "";
    const st = data.principalSubdivision || "";
    return [locality, st].filter(Boolean).join(", ");
  }

  function fetchJson(url) {
    return fetch(url, { headers: { Accept: "application/json" } }).then(function (res) {
      if (!res.ok) throw new Error("geocode " + res.status);
      return res.json();
    });
  }

  function reverseGeocode(lat, lng) {
    return enqueueGeocode(function () {
      const nominatim = "https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=" +
        encodeURIComponent(lat) + "&lon=" + encodeURIComponent(lng);
      return fetchJson(nominatim).then(function (data) {
        const label = shortFromNominatim(data);
        if (label) return label;
        throw new Error("empty nominatim");
      }).catch(function () {
        const bdc = "https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en&latitude=" +
          encodeURIComponent(lat) + "&longitude=" + encodeURIComponent(lng);
        return fetchJson(bdc).then(function (data) {
          return shortFromBigDataCloud(data) || "";
        });
      });
    });
  }

  function getBrowserPosition() {
    return new Promise(function (resolve) {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        function () { resolve(null); },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    });
  }

  function startLocationCapture() {
    const capture = freshLocationCapture();
    locationCapture = capture;
    capture.status = "pending";
    setLocStatus("Location: getting GPS…");
    capture.promise = getBrowserPosition().then(function (pos) {
      if (!pos) {
        capture.status = "unavailable";
        setLocStatus("Location unavailable. You can add it later.");
        return capture;
      }
      capture.lat = pos.lat;
      capture.lng = pos.lng;
      setLocStatus("Location: looking up address…");
      return reverseGeocode(pos.lat, pos.lng).then(function (address) {
        capture.address = address || "";
        capture.status = "ok";
        if (capture.address) setLocStatus("Location: " + capture.address);
        else setLocStatus("Location saved. Address unavailable.");
        return capture;
      }).catch(function () {
        capture.status = "ok";
        capture.address = "";
        setLocStatus("Location saved. Address unavailable.");
        return capture;
      });
    });
    return capture.promise;
  }

  function preparePromptLocation() {
    locationCapture = freshLocationCapture();
    setLocStatus("Location: checking…");
    permissionState().then(function (state) {
      if (state === "granted" || explainerSeen()) {
        if (state === "denied") {
          locationCapture.status = "unavailable";
          setLocStatus("Location unavailable. You can add it later.");
          return;
        }
        startLocationCapture();
        return;
      }
      openOverlay(els.geoExplainer);
    });
  }

  function previousStop() {
    const ordered = chronological(state.entries);
    return ordered.length ? ordered[ordered.length - 1] : null;
  }

  function locationFieldsFromCapture(capture) {
    if (capture && capture.status === "ok" && capture.lat != null && capture.lng != null) {
      const text = hasText(capture.address)
        ? capture.address
        : ("Lat " + Number(capture.lat).toFixed(5) + ", Lng " + Number(capture.lng).toFixed(5));
      return { text: text, lat: capture.lat, lng: capture.lng };
    }
    return { text: PLACEHOLDER, lat: null, lng: null };
  }

  function showPrompt() {
    els.prompt.classList.add("open");
    els.logView.classList.remove("open");
    setPromptValue("");
    els.promptError.textContent = "";
    if (els.purposeInput) els.purposeInput.value = "";
    preparePromptLocation();
    try {
      const url = new URL(location.href);
      url.searchParams.delete("view");
      url.searchParams.set("go", "1");
      history.replaceState(null, "", url.pathname + url.search);
    } catch (err) { /* ignore */ }
    setTimeout(function () {
      els.odoInput.focus({ preventScroll: true });
    }, 60);
  }

  function showLog() {
    els.prompt.classList.remove("open");
    els.logView.classList.add("open");
    renderLog();
    try {
      const url = new URL(location.href);
      url.searchParams.delete("go");
      url.searchParams.set("view", "log");
      history.replaceState(null, "", url.pathname + url.search);
    } catch (err) { /* ignore */ }
  }

  function shouldOpenPromptFromUrl() {
    const params = new URLSearchParams(location.search);
    if (params.get("view") === "log") return false;
    return true;
  }

  function savePrompt() {
    const typed = parseOdometer(els.odoInput.value);
    if (!Number.isFinite(typed)) {
      els.promptError.textContent = "Enter the odometer reading.";
      els.odoInput.focus({ preventScroll: true });
      return;
    }
    const last = lastOdometerEntry(null);
    if (last && typed < Number(last.odometer)) {
      els.promptError.textContent =
        "This reading (" + formatNumber(typed) + ") is lower than the last reading (" +
        formatNumber(Number(last.odometer)) + "). Check the number, or edit the earlier entry.";
      els.odoInput.focus({ preventScroll: true });
      return;
    }

    if (savingPrompt) return;
    savingPrompt = true;
    els.savePromptBtn.textContent = "Saving…";

    const finish = function () {
      const now = nowLocalParts();
      const dateStr = now.year + "-" + now.month + "-" + now.day;
      const timeStr = now.hour + ":" + now.minute;
      const here = locationFieldsFromCapture(locationCapture);
      const prev = previousStop();
      const fromText = prev && hasText(prev.toText) ? prev.toText : PLACEHOLDER;
      state.entries.push({
        id: uid(),
        kind: "odometer",
        datetime: isoFromLocalInputs(dateStr, timeStr),
        odometer: typed,
        note: "",
        flag: null,
        dateOnly: false,
        fromText: fromText,
        fromLat: prev && prev.toLat != null ? prev.toLat : null,
        fromLng: prev && prev.toLng != null ? prev.toLng : null,
        toText: here.text,
        toLat: here.lat,
        toLng: here.lng,
        purpose: (els.purposeInput && els.purposeInput.value || "").trim()
      });
      saveState();
      savingPrompt = false;
      els.savePromptBtn.textContent = "Save";
      showLog();
    };

    if (locationCapture && locationCapture.status === "pending" && locationCapture.promise) {
      locationCapture.promise.then(finish, finish);
    } else {
      finish();
    }
  }

  function openOverlay(el) {
    el.hidden = false;
    el.classList.add("open");
  }

  function closeOverlay(el) {
    el.classList.remove("open");
    el.hidden = true;
  }

  function fillDateTimeInputs(iso, dateOnly) {
    const p = partsInTZ(iso || new Date().toISOString());
    els.editDateInput.value = p.year + "-" + p.month + "-" + p.day;
    els.editTimeInput.value = dateOnly ? "" : p.hour + ":" + p.minute;
  }

  function openEdit(id) {
    const entry = state.entries.find(function (e) { return e.id === id; });
    if (!entry) return;
    editingId = id;
    els.editError.textContent = "";
    els.editNoteInput.value = entry.note || "";
    els.editFromInput.value = isPlaceholder(entry.fromText) ? "" : (entry.fromText || "");
    els.editToInput.value = isPlaceholder(entry.toText) ? "" : (entry.toText || "");
    els.editPurposeInput.value = entry.purpose || "";
    fillDateTimeInputs(entry.datetime, entry.dateOnly);
    if (entry.kind === "carryover") {
      els.editOdoField.hidden = true;
      els.editMilesField.hidden = false;
      els.editMilesInput.value = String(entry.carryMiles == null ? "" : entry.carryMiles);
    } else {
      els.editOdoField.hidden = false;
      els.editMilesField.hidden = true;
      els.editOdoInput.value = String(entry.odometer == null ? "" : entry.odometer);
    }
    openOverlay(els.editOverlay);
  }


  function applyEditedPlaces(entry) {
    const fromText = (els.editFromInput.value || "").trim();
    const toText = (els.editToInput.value || "").trim();
    const purpose = (els.editPurposeInput.value || "").trim();
    const prevFrom = entry.fromText || "";
    const prevTo = entry.toText || "";
    entry.fromText = fromText || PLACEHOLDER;
    entry.toText = toText || PLACEHOLDER;
    entry.purpose = purpose;
    if (fromText !== prevFrom && !(isPlaceholder(prevFrom) && !fromText)) {
      entry.fromLat = null;
      entry.fromLng = null;
    }
    if (toText !== prevTo && !(isPlaceholder(prevTo) && !toText)) {
      entry.toLat = null;
      entry.toLng = null;
    }
  }

  function saveEdit() {
    const entry = state.entries.find(function (e) { return e.id === editingId; });
    if (!entry) return;
    els.editError.textContent = "";
    if (!els.editDateInput.value) {
      els.editError.textContent = "Enter a date.";
      return;
    }
    const datetime = isoFromLocalInputs(els.editDateInput.value, els.editTimeInput.value);
    const note = (els.editNoteInput.value || "").trim();

    if (entry.kind === "carryover") {
      const miles = Number(String(els.editMilesInput.value).replace(/,/g, "").trim());
      if (!Number.isFinite(miles) || miles < 0) {
        els.editError.textContent = "Enter the carry-over miles.";
        return;
      }
      entry.carryMiles = Math.round(miles * 10) / 10;
      entry.note = note;
      entry.datetime = datetime;
      entry.dateOnly = !els.editTimeInput.value;
      applyEditedPlaces(entry);
      saveState();
      renderLog();
      closeOverlay(els.editOverlay);
      return;
    }

    const typed = parseOdometer(els.editOdoInput.value);
    if (!Number.isFinite(typed)) {
      els.editError.textContent = "Enter the odometer reading.";
      return;
    }
    const neighbors = neighborOdometers(entry.id, datetime);
    if (neighbors.prev && typed < Number(neighbors.prev.odometer)) {
      els.editError.textContent =
        "This reading is lower than the previous reading (" +
        formatNumber(Number(neighbors.prev.odometer)) + ").";
      return;
    }
    if (neighbors.next && typed > Number(neighbors.next.odometer)) {
      els.editError.textContent =
        "This reading is higher than the next reading (" +
        formatNumber(Number(neighbors.next.odometer)) + ").";
      return;
    }
    entry.odometer = typed;
    entry.note = note;
    entry.datetime = datetime;
    entry.dateOnly = !els.editTimeInput.value;
    applyEditedPlaces(entry);
    saveState();
    renderLog();
    closeOverlay(els.editOverlay);
  }

  function openDelete(id) {
    const entry = state.entries.find(function (e) { return e.id === id; });
    if (!entry) return;
    pendingDeleteId = id;
    let detail;
    if (entry.kind === "carryover") {
      detail = "Delete the " + formatNumber(Number(entry.carryMiles) || 0) +
        "-mile carry-over from " + formatEntryWhen(entry) + "?";
    } else {
      detail = "Delete the odometer reading " + formatNumber(Number(entry.odometer)) +
        " from " + formatEntryWhen(entry) + "?";
    }
    els.deleteDetail.textContent = detail;
    openOverlay(els.deleteOverlay);
  }

  function confirmDelete() {
    if (!pendingDeleteId) return;
    state.entries = state.entries.filter(function (e) { return e.id !== pendingDeleteId; });
    pendingDeleteId = null;
    saveState();
    renderLog();
    closeOverlay(els.deleteOverlay);
  }

  function csvCell(value) {
    const s = String(value == null ? "" : value);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function exportCsv() {
    const header = ["Date", "Time", "Odometer", "Miles since last", "From", "To", "Latitude", "Longitude", "From latitude", "From longitude", "Purpose", "Note", "Flag"];
    const rows = computedRows().map(function (row) {
      const e = row.entry;
      const p = partsInTZ(e.datetime);
      const date = p.year + "-" + p.month + "-" + p.day;
      const time = e.dateOnly ? "" : p.hour + ":" + p.minute;
      const odo = isOdometerEntry(e) ? String(e.odometer) : "";
      const coord = function (n) { return n == null || !Number.isFinite(Number(n)) ? "" : String(n); };
      return [
        date,
        time,
        odo,
        formatNumber(row.miles).replace(/,/g, ""),
        e.fromText || "",
        e.toText || "",
        coord(e.toLat),
        coord(e.toLng),
        coord(e.fromLat),
        coord(e.fromLng),
        e.purpose || "",
        e.note || "",
        e.flag || ""
      ];
    });
    const csv = [header].concat(rows).map(function (row) {
      return row.map(csvCell).join(",");
    }).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const p = nowLocalParts();
    a.href = url;
    a.download = "odometer-log-" + p.year + "-" + p.month + "-" + p.day + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // Keypad
  els.keypad.addEventListener("click", function (ev) {
    const btn = ev.target.closest("button[data-key]");
    if (!btn) return;
    const key = btn.getAttribute("data-key");
    let digits = digitsOnly(els.odoInput.value);
    if (key === "clear") digits = "";
    else if (key === "back") digits = digits.slice(0, -1);
    else if (/^\d$/.test(key)) {
      if (digits.length < MAX_DIGITS) digits += key;
    }
    setPromptValue(digits);
    els.odoInput.focus({ preventScroll: true });
  });

  els.odoInput.addEventListener("input", function () {
    const digits = digitsOnly(els.odoInput.value);
    if (els.odoInput.value !== digits) els.odoInput.value = digits;
    els.promptError.textContent = "";
    updatePromptHints();
  });

  els.odoInput.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") {
      ev.preventDefault();
      savePrompt();
    }
  });

  els.savePromptBtn.addEventListener("click", savePrompt);
  els.skipBtn.addEventListener("click", showLog);
  els.enterOdoBtn.addEventListener("click", showPrompt);
  els.exportBtn.addEventListener("click", exportCsv);
  els.saveEditBtn.addEventListener("click", saveEdit);
  els.cancelEditBtn.addEventListener("click", function () { closeOverlay(els.editOverlay); });
  els.cancelDeleteBtn.addEventListener("click", function () {
    pendingDeleteId = null;
    closeOverlay(els.deleteOverlay);
  });
  els.confirmDeleteBtn.addEventListener("click", confirmDelete);

  els.entryList.addEventListener("click", function (ev) {
    const btn = ev.target.closest("button");
    if (!btn) return;
    const article = ev.target.closest(".entry");
    if (!article) return;
    const id = article.getAttribute("data-id");
    if (btn.classList.contains("js-edit") || btn.classList.contains("js-add-place")) openEdit(id);
    if (btn.classList.contains("js-delete")) openDelete(id);
  });

  els.geoContinueBtn.addEventListener("click", function () {
    markExplainerSeen();
    closeOverlay(els.geoExplainer);
    startLocationCapture();
    els.odoInput.focus({ preventScroll: true });
  });
  els.geoSkipBtn.addEventListener("click", function () {
    markExplainerSeen();
    closeOverlay(els.geoExplainer);
    locationCapture.status = "unavailable";
    setLocStatus("Location unavailable. You can add it later.");
    els.odoInput.focus({ preventScroll: true });
  });

  els.editOverlay.addEventListener("click", function (ev) {
    if (ev.target === els.editOverlay) closeOverlay(els.editOverlay);
  });
  els.deleteOverlay.addEventListener("click", function (ev) {
    if (ev.target === els.deleteOverlay) {
      pendingDeleteId = null;
      closeOverlay(els.deleteOverlay);
    }
  });

  if ("launchQueue" in window && window.launchQueue && window.launchQueue.setConsumer) {
    window.launchQueue.setConsumer(function (launchParams) {
      try {
        const target = launchParams && launchParams.targetURL ? new URL(launchParams.targetURL) : null;
        if (!target) return;
        if (target.searchParams.get("view") === "log") showLog();
        else showPrompt();
      } catch (err) { /* ignore */ }
    });
  }

  if (shouldOpenPromptFromUrl()) showPrompt();
  else showLog();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").then(function (reg) {
      function showUpdateIfWaiting() {
        if (reg.waiting && navigator.serviceWorker.controller) {
          els.updateBanner.hidden = false;
          els.updateBanner.classList.add("show");
        }
      }
      showUpdateIfWaiting();
      reg.addEventListener("updatefound", function () {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener("statechange", function () {
          if (worker.state === "installed") showUpdateIfWaiting();
        });
      });
    }).catch(function () {});

    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!refreshing) return;
      refreshing = false;
      window.location.reload();
    });

    els.reloadUpdateBtn.addEventListener("click", function () {
      navigator.serviceWorker.getRegistration().then(function (reg) {
        if (reg && reg.waiting) {
          refreshing = true;
          reg.waiting.postMessage({ type: "SKIP_WAITING" });
        } else {
          window.location.reload();
        }
      });
    });
  }
})();

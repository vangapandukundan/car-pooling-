// CarPool 3D — Guided Steps, Live GPS, AC Meter, AI Optimizer & Fair Split

const AC_MODES = {
  off: { label: 'Off', multiplier: 0.0, gauge: '8%' },
  eco: { label: 'Eco (+12%)', multiplier: 0.12, gauge: '52%' },
  max: { label: 'Max (+25%)', multiplier: 0.25, gauge: '100%' },
};

const SPLIT_LABELS = {
  segment: 'Fair Segment Split',
  detour: 'AI Detour Fair-Share',
  equal: 'Flat Equal Split',
};

const state = {
  points: [], // { id, name, lat, lng }
  riders: [], // { id, name, startIdx, endIdx }
  acMode: 'eco',
  selectedCarId: 'swift-2024',
  fuelCity: 'hyderabad',
  fuelType: 'Petrol',
  mileage: 24.8,
  fuelPrice: 116.15,
  baseRate: 4.68,
  tollCost: 0,
  driverSplits: true,
  poolMode: 'segment',
  idleMins: 15,
  restMins: 0,
  acDuringRest: false,
  gmapsLegs: null,
  gpsWatchId: null,
  driverPos: null,
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// DOM refs
const startPointInput = $('#start-point-input');
const startResultsEl = $('#start-results');
const pointNameInput = $('#point-name-input');
const searchResultsEl = $('#search-results');
const destPointInput = $('#dest-point-input');
const destResultsEl = $('#dest-results');
const btnUseGpsStart = $('#btn-use-gps-start');
const btnReset = $('#btn-reset');
const btnGps = $('#btn-gps');
const btnAiOptimize = $('#btn-ai-optimize');
const modalAiOpt = $('#modal-ai-opt');
const gpsStatusEl = $('#gps-status');
const stopListEl = $('#stop-list');
const stopCountEl = $('#stop-count');

const carSearchInput = $('#car-search');
const vehicleTypeSelect = $('#vehicle-type');
const fuelCitySelect = $('#fuel-city');
const fuelTypeInput = $('#fuel-type');
const mileageLabel = $('#mileage-label');
const fuelPriceLabel = $('#fuel-price-label');
const mileageInput = $('#vehicle-mileage');
const fuelPriceInput = $('#fuel-price');
const baseRateInput = $('#base-rate');
const tollCostInput = $('#toll-cost');
const driverSplitsCheck = $('#driver-splits');
const idleMinsInput = $('#idle-mins');
const restMinsInput = $('#rest-mins');
const acDuringRestCheck = $('#ac-during-rest');
const acGaugeFill = $('#ac-gauge-fill');

const riderNameInput = $('#rider-name');
const riderStartSelect = $('#rider-start');
const riderEndSelect = $('#rider-end');
const btnAddRider = $('#btn-add-rider');
const riderListEl = $('#rider-list');
const riderCountEl = $('#rider-count');

const statDistance = $('#stat-distance');
const statBaseCost = $('#stat-base-cost');
const statAcCost = $('#stat-ac-cost');
const statTollCost = $('#stat-toll-cost');
const statTotalCost = $('#stat-total-cost');
const personBreakdownEl = $('#person-breakdown');
const segmentBreakdownEl = $('#segment-breakdown');

// Guided Step Navigation
function goStep(stepKey) {
  $$('.step').forEach((b) => b.classList.toggle('sel', b.dataset.step === stepKey));
  $$('.panel').forEach((p) => p.classList.toggle('on', p.dataset.panel === stepKey));
}
$$('.step').forEach((b) => (b.onclick = () => goStep(b.dataset.step)));
$$('[data-go]').forEach((b) => (b.onclick = () => goStep(b.dataset.go)));

// Bill sub-tabs
$$('#bt button').forEach((b) => {
  b.onclick = () => {
    $$('#bt button').forEach((x) => x.classList.toggle('on', x === b));
    $$('[data-bp]').forEach((p) => (p.style.display = p.dataset.bp === b.dataset.b ? 'flex' : 'none'));
  };
});

// Drawer & Map Modal
const ov = $('#ov');
const dr = $('#drawer');
const mm = $('#mapModal');
function closeAll() {
  ov.classList.remove('on');
  dr.classList.remove('on');
  mm.classList.remove('on');
}
$('#openAdv').onclick = () => { ov.classList.add('on'); dr.classList.add('on'); };
$('#closeAdv').onclick = closeAll;
$('#doneAdv').onclick = closeAll;
$('#closeMap').onclick = closeAll;
ov.onclick = closeAll;

$$('#dtabs button').forEach((b) => {
  b.onclick = () => {
    $$('#dtabs button').forEach((x) => x.classList.toggle('on', x === b));
    $$('.dp').forEach((p) => p.classList.toggle('on', p.dataset.dp === b.dataset.d));
  };
});

function distanceKm(p1, p2) {
  const R = 6371;
  const dLat = ((p2.lat - p1.lat) * Math.PI) / 180;
  const dLon = ((p2.lng - p1.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
  Math.cos((p1.lat * Math.PI) / 180) * Math.cos((p2.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

  function addStopPoint(name, lat, lng, insertMiddle = false) {
    const pt = { id: Date.now() + Math.random(), name, lat, lng };
      if (insertMiddle && state.points.length >= 2) {
        state.points.splice(state.points.length - 1, 0, pt);
      } else {
        state.points.push(pt);
      }
      state.gmapsLegs = null;
      renderAll();
      updateRoute();
    }

    function populateCarDropdown(filterText = '') {
      const q = filterText.trim().toLowerCase();
      const filtered = INDIA_CARS.filter((c) => `${c.brand} ${c.model} ${c.fuel} ${c.year}`.toLowerCase().includes(q));
      vehicleTypeSelect.innerHTML = '';
      if (filtered.length === 0) {
        vehicleTypeSelect.add(new Option('No match (use Custom)', 'custom'));
      } else {
        filtered.forEach((car) => {
          const unit = car.fuel === 'CNG' ? 'km/kg' : car.fuel === 'EV' ? 'km/kWh' : 'km/L';
          vehicleTypeSelect.add(new Option(`${car.brand} ${car.model} — ${car.fuel} (${car.mileage} ${unit})`, car.id));
        });
        vehicleTypeSelect.add(new Option('Custom Vehicle', 'custom'));
      }
      if (filtered.some((c) => c.id === state.selectedCarId)) {
        vehicleTypeSelect.value = state.selectedCarId;
      }
    }

    function applyCarSelection(carId) {
      state.selectedCarId = carId;
      const car = INDIA_CARS.find((c) => c.id === carId);
      if (!car) return;

      state.fuelType = car.fuel;
      state.mileage = car.mileage;
      const cityRates = CITY_FUEL_PRICES[state.fuelCity] || DEFAULT_FUEL_PRICES;
      if (state.fuelCity !== 'custom') {
        state.fuelPrice = cityRates[car.fuel] ?? 116.15;
      }

      fuelTypeInput.value = car.fuel;
      const unit = car.fuel === 'CNG' ? 'km/kg' : car.fuel === 'EV' ? 'km/kWh' : 'km/L';
      mileageLabel.textContent = `Mileage (${unit})`;
      fuelPriceLabel.textContent = car.fuel === 'CNG' ? 'Price (₹/kg)' : car.fuel === 'EV' ? 'Tariff (₹/kWh)' : 'Price (₹/L)';
      mileageInput.value = state.mileage;
      fuelPriceInput.value = state.fuelPrice;

      $('#carcard-name').textContent = car.model;
      $('#carcard-sub').textContent = `${car.brand}, ${car.year}`;
      $('#summary-mileage').value = `${car.mileage} ${unit}`;
      $('#step-veh-v').textContent = `${car.model.split(' ')[0]}, ${car.fuel}`;

      updateBaseRateFromVehicle();
    }

    function updateBaseRateFromVehicle() {
      const mileage = state.mileage > 0 ? state.mileage : 1;
      state.baseRate = state.fuelPrice / mileage;
      baseRateInput.value = state.baseRate.toFixed(2);
      $('#carcard-rate').textContent = `₹${state.baseRate.toFixed(2)}`;
    }

    function renderStopsList() {
      stopListEl.innerHTML = '';
      stopCountEl.textContent = state.points.length;
      $('#step-route-v').textContent = `${state.points.length} ${state.points.length === 1 ? 'stop' : 'stops'}`;

      $('#lblA-text').textContent = state.points[0]?.name || 'Start';
      $('#lblB-text').textContent = state.points.length > 1 ? state.points[state.points.length - 1].name : 'Destination';

      if (state.points.length === 0) {
        stopListEl.innerHTML = '<li class="empty-state">No stops yet. Search Start, Sharing &amp; Destination points.</li>';
        return;
      }

      state.points.forEach((pt, idx) => {
        const isStart = idx === 0;
        const isEnd = idx === state.points.length - 1 && state.points.length > 1;
        const bg = isStart ? '#34d399' : isEnd ? '#fbbf24' : '#60a5fa';
        const mk = isStart ? 'S' : isEnd ? 'D' : String(idx);
        const role = isStart ? 'Start' : isEnd ? 'Destination' : 'Pickup';

        const li = document.createElement('li');
        li.className = 'si';
        li.innerHTML = `
      <span class="mk" style="background:${bg}">${mk}</span>
      <span class="nm">${pt.name}<div class="rl">${role}</div></span>
      <span class="ctl">
        <button class="ib" data-act="up" ${idx === 0 ? 'disabled' : ''}><i class="icon-arrow-up"></i></button>
        <button class="ib" data-act="down" ${idx === state.points.length - 1 ? 'disabled' : ''}><i class="icon-arrow-down"></i></button>
        <button class="ib x" data-act="del"><i class="icon-x"></i></button>
      </span>
    `;
          li.querySelector('[data-act="up"]').onclick = () => {
            if (idx === 0) return;
            [state.points[idx - 1], state.points[idx]] = [state.points[idx], state.points[idx - 1]];
          state.gmapsLegs = null; renderAll(); updateRoute();
        };
        li.querySelector('[data-act="down"]').onclick = () => {
          if (idx >= state.points.length - 1) return;
          [state.points[idx], state.points[idx + 1]] = [state.points[idx + 1], state.points[idx]];
        state.gmapsLegs = null; renderAll(); updateRoute();
      };
      li.querySelector('[data-act="del"]').onclick = () => {
        state.points.splice(idx, 1);
      state.riders = state.riders.filter((r) => r.startIdx < state.points.length && r.endIdx < state.points.length && r.endIdx > r.startIdx);
      state.gmapsLegs = null; renderAll(); updateRoute();
    };
    stopListEl.appendChild(li);
  });
}

function renderPointSelects() {
  const prevStart = riderStartSelect.value;
  const prevEnd = riderEndSelect.value;
  riderStartSelect.innerHTML = '';
  riderEndSelect.innerHTML = '';

  state.points.forEach((pt, idx) => {
    riderStartSelect.add(new Option(`${idx + 1}. ${pt.name}`, idx));
    riderEndSelect.add(new Option(`${idx + 1}. ${pt.name}`, idx));
  });

  if (state.points.length >= 2) {
    riderStartSelect.value = prevStart && Number(prevStart) < state.points.length - 1 ? prevStart : '0';
    riderEndSelect.value = prevEnd && Number(prevEnd) > Number(riderStartSelect.value) ? prevEnd : String(state.points.length - 1);
  }
}

function renderRiders() {
  riderListEl.innerHTML = '';
  const totalPpl = state.riders.length + (state.driverSplits && state.points.length >= 2 ? 1 : 0);
  riderCountEl.textContent = totalPpl;
  $('#step-trav-v').textContent = `${totalPpl} ${totalPpl === 1 ? 'person' : 'people'}`;

    if (state.driverSplits && state.points.length >= 2) {
      const startNm = state.points[0].name;
      const endNm = state.points[state.points.length - 1].name;
      const li = document.createElement('li');
      li.className = 'tr';
      li.innerHTML = `
      <div class="av">D</div>
      <div><div class="nm">Driver (You)</div><div class="mt">${startNm} → ${endNm}</div></div>
      <span class="km">Full route</span>
    `;
      riderListEl.appendChild(li);
    }

    if (state.riders.length === 0 && !(state.driverSplits && state.points.length >= 2)) {
      riderListEl.innerHTML = '<li class="empty-state">Add stops and travelers to split the ride.</li>';
      return;
    }

    state.riders.forEach((r) => {
      const startName = state.points[r.startIdx]?.name || '?';
      const endName = state.points[r.endIdx]?.name || '?';
      const li = document.createElement('li');
      li.className = 'tr';
      li.innerHTML = `
      <div class="av">${r.name.charAt(0).toUpperCase()}</div>
      <div><div class="nm">${r.name}</div><div class="mt">${startName} → ${endName}</div></div>
      <button class="ib x" style="margin-left:auto" title="Remove"><i class="icon-x"></i></button>
    `;
        li.querySelector('.ib.x').onclick = () => {
          state.riders = state.riders.filter((x) => x.id !== r.id);
          renderAll();
    };
    riderListEl.appendChild(li);
  });
}

  function renderAcAndSplitSummary() {
    const cfg = AC_MODES[state.acMode];
    acGaugeFill.style.width = cfg.gauge;
    $$('#acseg button').forEach((b) => b.classList.toggle('on', b.dataset.ac === state.acMode));
    $('#summary-ac').value = cfg.label;
    $('#summary-split').value = SPLIT_LABELS[state.poolMode];
    $('#bill-split-lbl').textContent = SPLIT_LABELS[state.poolMode];
  }

  function calculateAndRenderSummary() {
    const acMult = AC_MODES[state.acMode].multiplier;
    const activePoolParticipants = [...state.riders];
    if (state.driverSplits && state.points.length >= 2) {
      activePoolParticipants.unshift({ id: 'driver', name: 'Driver (You)', startIdx: 0, endIdx: state.points.length - 1 });
    }

    let totalDist = 0;
    const segments = [];
    for (let i = 0; i < state.points.length - 1; i++) {
      const p1 = state.points[i];
      const p2 = state.points[i + 1];
      const leg = state.gmapsLegs && state.gmapsLegs[i];
      const dist = leg ? leg.distanceKm : distanceKm(p1, p2);
      totalDist += dist;
      const activeRiders = activePoolParticipants.filter((r) => r.startIdx <= i && r.endIdx > i);
      const segTotal = dist * state.baseRate * (1 + acMult);
      segments.push({ label: `${p1.name} → ${p2.name}`, dist, segTotal, activeRiders });
    }

    const baseCost = totalDist * state.baseRate;
    const acMoveCost = baseCost * acMult;
    const totalIdleMins = state.idleMins + (state.acDuringRest ? state.restMins : 0);
    const idleCost = calcIdleFuelCost(totalIdleMins, state.fuelType, state.acMode, state.fuelPrice);
    const acCost = acMoveCost + idleCost;
    const tollCost = state.tollCost || 0;
    const totalCost = baseCost + acCost + tollCost;

    statDistance.textContent = `${totalDist.toFixed(1)} km`;
    statBaseCost.textContent = `₹${baseCost.toFixed(2)}`;
    statAcCost.textContent = `₹${acCost.toFixed(2)}`;
    statTollCost.textContent = `₹${tollCost.toFixed(2)}`;
    statTotalCost.textContent = `₹${totalCost.toFixed(2)}`;
    $('#step-bill-v').textContent = `₹${totalCost.toFixed(2)}`;

    // Per-person chat bubbles
    personBreakdownEl.innerHTML = '';
    if (activePoolParticipants.length === 0 || segments.length === 0) {
      personBreakdownEl.innerHTML = '<div class="empty-state">Add at least 2 stops and travelers to see shares.</div>';
    } else {
      const shares = new Map(activePoolParticipants.map((r) => [r.id, 0]));
      const riderSteps = new Map(activePoolParticipants.map((r) => [r.id, []]));
      const extraPerSeg = segments.length > 0 ? (idleCost + tollCost) / segments.length : 0;

      if (state.poolMode === 'equal') {
        const eq = totalCost / activePoolParticipants.length;
        activePoolParticipants.forEach((r) => {
          shares.set(r.id, eq);
          riderSteps.get(r.id).push(`₹${totalCost.toFixed(2)} ÷ ${activePoolParticipants.length} ppl`);
        });
      } else if (state.poolMode === 'detour') {
        const stopDetours = computeStopDetours(state.points, distanceKm);
        const detourCostPerStop = stopDetours.map((d) => d * state.baseRate * (1 + acMult));
        const totalDetourCost = detourCostPerStop.reduce((a, b) => a + b, 0);
        const coreFactor = Math.max(0, baseCost + acMoveCost - totalDetourCost) / Math.max(0.01, baseCost + acMoveCost);

        segments.forEach((seg, sIdx) => {
          if (seg.activeRiders.length > 0) {
            const segCost = seg.segTotal * coreFactor + extraPerSeg;
            const perRider = segCost / seg.activeRiders.length;
            seg.activeRiders.forEach((r) => {
              shares.set(r.id, shares.get(r.id) + perRider);
              riderSteps.get(r.id).push(`₹${segCost.toFixed(2)}÷${seg.activeRiders.length} (Leg ${sIdx + 1})`);
            });
          }
        });

        detourCostPerStop.forEach((dCost, stopIdx) => {
          if (dCost <= 0.01) return;
          const stopRiders = activePoolParticipants.filter((r) => r.startIdx === stopIdx || r.endIdx === stopIdx);
          if (stopRiders.length > 0) {
            const perD = dCost / stopRiders.length;
            stopRiders.forEach((r) => {
              shares.set(r.id, shares.get(r.id) + perD);
              riderSteps.get(r.id).push(`+₹${perD.toFixed(2)} detour`);
            });
          }
        });
      } else {
        segments.forEach((seg, sIdx) => {
          if (seg.activeRiders.length > 0) {
            const segCost = seg.segTotal + extraPerSeg;
            const perRider = segCost / seg.activeRiders.length;
            seg.activeRiders.forEach((r) => {
              shares.set(r.id, shares.get(r.id) + perRider);
              riderSteps.get(r.id).push(`₹${segCost.toFixed(2)}÷${seg.activeRiders.length} (Leg ${sIdx + 1})`);
            });
          }
        });
      }

      const chatLines = [];
      activePoolParticipants.forEach((r) => {
        const fromName = state.points[r.startIdx]?.name || 'Start';
        const toName = state.points[r.endIdx]?.name || 'Dest';
        const legNotes = [];
        let personKm = 0;

        segments.forEach((seg, sIdx) => {
          if (r.startIdx <= sIdx && r.endIdx > sIdx) {
            personKm += seg.dist;
            const others = seg.activeRiders.filter((x) => x.id !== r.id).map((x) => x.name);
            const sharedWith = others.length > 0 ? `shared with ${others.join(', ')}` : 'rode solo';
            const myPart = (seg.segTotal + extraPerSeg) / seg.activeRiders.length;
            legNotes.push(`Leg ${sIdx + 1} (${seg.label}, ${seg.dist.toFixed(1)} km — ${sharedWith}: ₹${myPart.toFixed(2)})`);
          }
        });

        const shareAmt = shares.get(r.id).toFixed(2);
        const formula = riderSteps.get(r.id).join(' + ') || '₹0.00';
        const explanation =
          state.poolMode === 'equal'
          ?`Rode <b>${fromName} → ${toName}</b> (${personKm.toFixed(1)} km). Total ₹${totalCost.toFixed(2)} split equally among ${activePoolParticipants.length} people.`
          : `Rode <b>${fromName} → ${toName}</b> (${personKm.toFixed(1)} km). ${legNotes.join('; ')}.`;

        chatLines.push(`${r.name}: ₹${shareAmt} — ${fromName} to ${toName} (${personKm.toFixed(1)} km)`);

      const bub = document.createElement('div');
      bub.className = 'bub';
      bub.innerHTML = `
          < div class="t" >
          <div class="av">${r.name.charAt(0).toUpperCase()}</div>
          <div><b>${r.name}</b><div class="r">${fromName} → ${toName}, ${personKm.toFixed(1)} km</div></div>
          <span class="amt">₹${shareAmt}</span>
          <button class="fx" title="Show/hide formula">ƒx</button>
        </div >
        <div class="chat-msg">${explanation}</div>
        <div class="formula">${formula}</div>
        `;
      bub.querySelector('.fx').onclick = () => bub.querySelector('.formula').classList.toggle('on');
      personBreakdownEl.appendChild(bub);
    });

    $('#btn-copy-chat').onclick = function () {
      const msg = `🚗 CarPool Bill(${ totalDist.toFixed(1) } km • Total ₹${ totalCost.toFixed(2) }): \n` + chatLines.join('\n');
      navigator.clipboard?.writeText(msg);
      const prev = this.innerHTML;
      this.innerHTML = '<i class="icon-check"></i>Copied';
      setTimeout(() => { this.innerHTML = prev; }, 1500);
    };
  }

  // Route Legs breakdown
  segmentBreakdownEl.innerHTML = '';
  if (segments.length === 0) {
    segmentBreakdownEl.innerHTML = '<div class="empty-state">Add at least 2 stops on the route.</div>';
  } else {
    const extraPerSeg = (idleCost + tollCost) / segments.length;
    segments.forEach((seg, sIdx) => {
      const segCost = seg.segTotal + extraPerSeg;
      const perEa = seg.activeRiders.length > 0 ? (segCost / seg.activeRiders.length).toFixed(2) : '0.00';
      const leg = document.createElement('div');
      leg.className = 'leg';
      leg.innerHTML = `
        < div class="t" >
          <span>Leg ${sIdx + 1}: ${seg.label} <small>${seg.dist.toFixed(1)} km, ${seg.activeRiders.length} people</small></span>
          <strong>₹${segCost.toFixed(2)}</strong>
          <button class="fx">ƒx</button>
        </div >
        <div class="formula">${seg.dist.toFixed(1)} km × ₹${state.baseRate.toFixed(2)} × ${(1 + acMult).toFixed(2)} AC + ₹${extraPerSeg.toFixed(2)} idle/toll = ₹${segCost.toFixed(2)} (÷${seg.activeRiders.length || 1} = ₹${perEa}/ea)</div>
      `;
      leg.querySelector('.fx').onclick = () => leg.querySelector('.formula').classList.toggle('on');
      segmentBreakdownEl.appendChild(leg);
    });
  }
}

function renderAll() {
  renderStopsList();
  renderPointSelects();
  renderRiders();
  renderAcAndSplitSummary();
  calculateAndRenderSummary();
}

// Listeners
btnReset.onclick = () => {
  state.points = [];
  state.riders = [];
  state.gmapsLegs = null;
  startPointInput.value = '';
  pointNameInput.value = '';
  destPointInput.value = '';
  renderAll();
  updateRoute();
};

btnUseGpsStart.onclick = () => {
  if (!navigator.geolocation) return alert('Geolocation not supported.');
  gpsStatusEl.textContent = 'Getting live GPS location...';
  gpsStatusEl.classList.remove('hidden');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      state.driverPos = { lat: latitude, lng: longitude };
      const startPt = { id: Date.now(), name: 'Live GPS Start', lat: latitude, lng: longitude };
      if (state.points.length > 0) state.points[0] = startPt;
      else state.points.push(startPt);
      startPointInput.value = 'Live GPS Start';
      state.gmapsLegs = null;
      gpsStatusEl.textContent = `Starting point set(${ latitude.toFixed(4) }, ${ longitude.toFixed(4) })`;
      renderAll();
      updateRoute();
    },
    (err) => { gpsStatusEl.textContent = `GPS error: ${ err.message } `; },
    { enableHighAccuracy: true }
  );
};

// Drawer controls
$$('#acseg button').forEach((b) => {
  b.onclick = () => {
    state.acMode = b.dataset.ac;
    renderAll();
  };
});

$$('#chips .chip').forEach((c) => {
  c.onclick = () => {
    $$('#chips .chip').forEach((x) => x.classList.toggle('on', x === c));
    state.idleMins = parseInt(c.dataset.mins, 10);
    idleMinsInput.value = state.idleMins;
    calculateAndRenderSummary();
  };
});

idleMinsInput.oninput = () => {
  $$('#chips .chip').forEach((c) => c.classList.remove('on'));
  const val = parseFloat(idleMinsInput.value);
  state.idleMins = Number.isFinite(val) && val >= 0 ? val : 0;
  calculateAndRenderSummary();
};

restMinsInput.oninput = () => {
  const val = parseFloat(restMinsInput.value);
  state.restMins = Number.isFinite(val) && val >= 0 ? val : 0;
  calculateAndRenderSummary();
};

acDuringRestCheck.onchange = () => {
  state.acDuringRest = acDuringRestCheck.checked;
  calculateAndRenderSummary();
};

$$('#splits .opt').forEach((o) => {
  o.onclick = () => {
    $$('#splits .opt').forEach((x) => x.classList.toggle('on', x === o));
    state.poolMode = o.dataset.mode;
    renderAll();
  };
});

carSearchInput.oninput = () => {
  populateCarDropdown(carSearchInput.value);
  const firstVal = vehicleTypeSelect.value;
  if (firstVal && firstVal !== 'custom') {
    applyCarSelection(firstVal);
    calculateAndRenderSummary();
  }
};

vehicleTypeSelect.onchange = () => {
  if (vehicleTypeSelect.value !== 'custom') applyCarSelection(vehicleTypeSelect.value);
  calculateAndRenderSummary();
};

fuelCitySelect.onchange = () => {
  state.fuelCity = fuelCitySelect.value;
  if (state.fuelCity !== 'custom') {
    state.fuelPrice = CITY_FUEL_PRICES[state.fuelCity][state.fuelType] ?? 116.15;
    fuelPriceInput.value = state.fuelPrice;
    updateBaseRateFromVehicle();
    calculateAndRenderSummary();
  }
};

mileageInput.oninput = () => {
  const val = parseFloat(mileageInput.value);
  state.mileage = Number.isFinite(val) && val > 0 ? val : 1;
  vehicleTypeSelect.value = 'custom';
  $('#summary-mileage').value = `${ state.mileage } km / L`;
  updateBaseRateFromVehicle();
  calculateAndRenderSummary();
};

fuelPriceInput.oninput = () => {
  const val = parseFloat(fuelPriceInput.value);
  state.fuelPrice = Number.isFinite(val) && val > 0 ? val : 0;
  fuelCitySelect.value = 'custom';
  updateBaseRateFromVehicle();
  calculateAndRenderSummary();
};

tollCostInput.oninput = () => {
  const val = parseFloat(tollCostInput.value);
  state.tollCost = Number.isFinite(val) && val >= 0 ? val : 0;
  calculateAndRenderSummary();
};

driverSplitsCheck.onchange = () => {
  state.driverSplits = driverSplitsCheck.checked;
  renderAll();
};

btnAddRider.onclick = () => {
  if (state.points.length < 2) return alert('Add at least 2 stops (Start & Destination) first.');
  const name = riderNameInput.value.trim() || `Person ${ state.riders.length + 1 } `;
  const startIdx = parseInt(riderStartSelect.value, 10);
  const endIdx = parseInt(riderEndSelect.value, 10);
  if (endIdx <= startIdx) return alert('Drop-off stop must be after pickup stop.');
  state.riders.push({ id: Date.now() + Math.random(), name, startIdx, endIdx });
  riderNameInput.value = '';
  renderAll();
};

function runAiOptimize() {
  if (state.points.length <= 3) return alert('Add at least 4 stops (Start + 2 middle stops + Dest) to optimize.');
  const result = optimizeIntermediateStops(state.points, distanceKm);
  if (result.savedKm > 0.05) {
    state.points = result.points;
    state.gmapsLegs = null;
    renderAll();
    updateRoute();
    gpsStatusEl.textContent = `AI reordered middle stops: saved ${ result.savedKm.toFixed(1) } km`;
  } else {
    gpsStatusEl.textContent = 'AI checked: current route order is already optimal.';
  }
  gpsStatusEl.classList.remove('hidden');
}
btnAiOptimize.onclick = runAiOptimize;
modalAiOpt.onclick = runAiOptimize;

// Live GPS Tracking
btnGps.onclick = () => {
  if (!navigator.geolocation) return alert('Geolocation not supported.');
  if (state.gpsWatchId !== null) {
    navigator.geolocation.clearWatch(state.gpsWatchId);
    state.gpsWatchId = null;
    btnGps.querySelector('span').textContent = 'Live GPS';
    gpsStatusEl.classList.add('hidden');
    return;
  }
  btnGps.querySelector('span').textContent = 'Stop GPS';
  gpsStatusEl.textContent = 'Tracking live GPS...';
  gpsStatusEl.classList.remove('hidden');

  state.gpsWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      state.driverPos = { lat: latitude, lng: longitude };
      if (state.points.length === 0) {
        state.points.push({ id: Date.now(), name: 'Live GPS Start', lat: latitude, lng: longitude });
        startPointInput.value = 'Live GPS Start';
        renderAll();
      } else if (state.points[0].name === 'Live GPS Start') {
        state.points[0].lat = latitude;
        state.points[0].lng = longitude;
        updateRoute();
      }
      let etaInfo = '';
      if (state.points.length >= 2) {
        const dest = state.points[state.points.length - 1];
        etaInfo = ` • ${ distanceKm(state.driverPos, dest).toFixed(1) } km to ${ dest.name } `;
      }
      gpsStatusEl.textContent = `Live: ${ latitude.toFixed(4) }, ${ longitude.toFixed(4) }${ etaInfo } `;
    },
    (err) => { gpsStatusEl.textContent = `GPS error: ${ err.message } `; },
    { enableHighAccuracy: true, maximumAge: 5000 }
  );
};

// Reusable Nominatim Place Search
function attachPlaceSearch(inputEl, resultsEl, onSelect) {
  let timer = null;
  inputEl.oninput = () => {
    clearTimeout(timer);
    const q = inputEl.value.trim();
    if (q.length < 3) { resultsEl.classList.add('hidden'); return; }
    timer = setTimeout(async () => {
      try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=5&q=${encodeURIComponent(q)}`);
      const items = await res.json();
      resultsEl.innerHTML = '';
      if (!items || items.length === 0) { resultsEl.classList.add('hidden'); return; }
      items.forEach((item) => {
        const li = document.createElement('li');
        li.textContent = item.display_name;
          li.onclick = () => {
            onSelect(item.display_name.split(',')[0], parseFloat(item.lat), parseFloat(item.lon));
            resultsEl.classList.add('hidden');
      };
      resultsEl.appendChild(li);
    });
    resultsEl.classList.remove('hidden');
} catch { resultsEl.classList.add('hidden'); }
    }, 350);
  };
}

attachPlaceSearch(startPointInput, startResultsEl, (name, lat, lng) => {
  const pt = { id: Date.now(), name, lat, lng };
  if (state.points.length > 0) state.points[0] = pt;
  else state.points.push(pt);
  startPointInput.value = name;
  state.gmapsLegs = null; renderAll(); updateRoute();
});

attachPlaceSearch(pointNameInput, searchResultsEl, (name, lat, lng) => {
  addStopPoint(name, lat, lng, state.points.length >= 2);
  pointNameInput.value = '';
});

attachPlaceSearch(destPointInput, destResultsEl, (name, lat, lng) => {
  const pt = { id: Date.now(), name, lat, lng };
  if (state.points.length >= 2) state.points[state.points.length - 1] = pt;
  else state.points.push(pt);
  destPointInput.value = name;
  state.gmapsLegs = null; renderAll(); updateRoute();
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.search-wrap')) {
    startResultsEl.classList.add('hidden');
    searchResultsEl.classList.add('hidden');
    destResultsEl.classList.add('hidden');
  }
});

// Leaflet Map Modal + OSRM Road Routing
let lmap = null;
let routeLayer = null;
let markersLayer = null;

  function renderMapMarkers() {
    if (!markersLayer) return;
    markersLayer.clearLayers();
    state.points.forEach((pt, idx) => {
      const isStart = idx === 0;
      const isEnd = idx === state.points.length - 1 && state.points.length > 1;
      const color = isStart ? '#34d399' : isEnd ? '#fbbf24' : '#60a5fa';
      L.circleMarker([pt.lat, pt.lng], { radius: 8, fillColor: color, color: '#fff', weight: 3, fillOpacity: 1 })
        .addTo(markersLayer)
        .bindPopup(`${idx + 1}. ${pt.name}`);
    });
  }

  async function updateRoute() {
      if (lmap) {
        renderMapMarkers();
        if (routeLayer) routeLayer.clearLayers();
      }
      if (state.points.length < 2) { calculateAndRenderSummary(); return; }

      const coords = state.points.map((p) => `${p.lng},${p.lat}`).join(';');
      try {
        const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`);
        const data = await res.json();
        if (data.code === 'Ok' && data.routes && data.routes[0]) {
          const route = data.routes[0];
            if (lmap && routeLayer) {
              const latlngs = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
              const poly = L.polyline(latlngs, { color: '#2563eb', weight: 5, opacity: 0.85 }).addTo(routeLayer);
              lmap.fitBounds(poly.getBounds(), { padding: [30, 30] });
            }
            state.gmapsLegs = route.legs.map((leg) => ({ distanceKm: leg.distance / 1000 }));
          }
      } catch { state.gmapsLegs = null; }
      calculateAndRenderSummary();
    }

      $('#openMap').onclick = () => {
        ov.classList.add('on');
        mm.classList.add('on');
        setTimeout(() => {
          if (!lmap && window.L) {
            lmap = L.map('lmap', { zoomControl: true }).setView([17.4399, 78.4983], 12);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 19 }).addTo(lmap);
            routeLayer = L.layerGroup().addTo(lmap);
            markersLayer = L.layerGroup().addTo(lmap);
            lmap.on('click', (e) => {
              const label = state.points.length === 0 ? 'Start' : `Stop ${state.points.length + 1}`;
              addStopPoint(label, e.latlng.lat, e.latlng.lng, state.points.length >= 2);
            });
            updateRoute();
          } else if (lmap) {
            lmap.invalidateSize();
            updateRoute();
          }
        }, 60);
      };

    // Initialize
    populateCarDropdown('');
    applyCarSelection('swift-2024');
    renderAll();

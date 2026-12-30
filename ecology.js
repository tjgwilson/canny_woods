(() => {
  const get = id => document.getElementById(id);
  const confidence = get('confidence');
  const period = get('period');
  const species = get('species');
  const ranking = get('ranking');
  const groups = document.querySelectorAll('[data-group]');
  const number = n => n.toLocaleString('en-GB');
  const sum = counts => Object.values(counts).reduce((a,b) => a+b, 0);
  const date = iso => new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
  });
  const range = dates => date(dates[0]) + ' – ' + date(dates[dates.length - 1]);
  let selected, bat, source, surveys, hours, events, totals;

  // Match the daily evidence calculation used by the Canny Woods pipeline.
  function filterSurvey({dates, hours, scores}, minimum) {
    const events = {};
    const daily = {};
    for (const [name, records] of Object.entries(scores)) {
      for (const [index, hour, score] of records) {
        if (score < minimum) continue;
        const counts = events[name] ||= {};
        counts[hour] = (counts[hour] || 0) + 1;
        const days = daily[name] ||= {};
        const item = days[dates[index]] ||= {uncertainty:1, peak:0, count:0};
        item.uncertainty *= 1 - score;
        item.peak = Math.max(item.peak, score);
        item.count++;
      }
      for (const item of Object.values(daily[name] || {})) {
        const support = 1 - item.uncertainty;
        if (support >= .9 && (item.peak >= .8 || item.count >= 2)) item.level = 'strong';
        else if (support >= .7 && item.peak >= .5) item.level = 'probable';
        else item.level = support >= .4 ? 'possible' : 'weak';
      }
    }
    return {dates, hours, events, daily};
  }

  function applyConfidence() {
    const minimum = confidence.valueAsNumber;
    get('threshold').value = minimum.toFixed(2);
    surveys = source.map(s => filterSurvey(s, minimum));
    update();
  }

  function chooseGroup(group) {
    bat = group === "bats";
    source = window.woodSurveys[group];
    groups.forEach(button => button.setAttribute('aria-pressed', button.dataset.group === group));
    period.replaceChildren(new Option('All surveys', 'all'));
    source.forEach((survey, i) => period.add(new Option(range(survey.dates), i)));
    applyConfidence();
  }

  function add(target, counts) {
    for (const [hour, count] of Object.entries(counts)) {
      target[hour] = (target[hour] || 0) + count;
    }
  }

  function update() {
    selected = period.value === 'all' ? surveys : [surveys[period.value]];
    const dates = [...new Set(selected.flatMap(s => s.dates))].sort();
    hours = {};
    events = {};
    totals = {};
    for (const survey of selected) {
      add(hours, survey.hours);
      for (const [name, counts] of Object.entries(survey.events)) {
        events[name] ||= {};
        add(events[name], counts);
        add(totals, counts);
      }
    }
    get('totals').textContent = [range(dates), dates.length + (bat ? ' survey nights' : ' recording days'),
      sum(hours).toFixed(1) + ' hours', number(sum(totals)) + ' events', Object.keys(events).length + ' species'].join('  ·  ');
    const names = Object.keys(events).sort();
    const previous = species.value;
    species.replaceChildren(new Option('All species', ''));
    const available = [...new Set(source.flatMap(s => Object.keys(s.scores)))].sort();
    available.forEach(name => species.add(new Option(name, name)));
    if ([...species.options].some(option => option.value === previous)) species.value = previous;

    ranking.replaceChildren();
    ranking.scrollTop = 0;
    names.sort((a,b) => sum(events[b]) - sum(events[a]));
    for (const name of names) {
      const count = sum(events[name]);
      const row = document.createElement('button');
      row.value = name;
      row.innerHTML = '<span></span><i></i><strong></strong>';
      row.firstChild.textContent = name;
      row.lastChild.textContent = number(count);
      row.querySelector('i').style.width = (100 * count / sum(events[names[0]])) + '%';
      row.onclick = () => {
        species.value = species.value === name ? '' : name;
        plot();
      };
      ranking.append(row);
    }
    if (!names.length) ranking.textContent = 'No events meet this threshold for the selected dates. Try lowering the confidence setting.';
    plot();
  }

  const player = get('call');
  let frame;
  function progress() {
    cancelAnimationFrame(frame);
    get('playhead').style.left = (100 * player.currentTime / player.duration || 0) + '%';
    if (!player.paused) frame = requestAnimationFrame(progress);
  }
  player.onplay = player.onseeked = player.onpause = player.onended = progress;

  function listen(name) {
    if (player.dataset.species === name) return;
    player.dataset.species = name;
    const clip = window.woodSurveys.clips[name];
    player.pause();
    player.removeAttribute('src');
    player.load();
    get('listening').hidden = !name;
    if (!name) return;
    get('clip-name').textContent = name;
    player.hidden = get('waterfall').closest('figure').hidden = !clip;
    get('clip-note').textContent = '';
    if (!clip) {
      get('clip-score').textContent = 'The recording with the highest score is unavailable.';
      return;
    }
    const base = 'assets/calls/' + clip.id;
    player.src = base + '.wav';
    player.setAttribute('aria-label', name + ' recording');
    get('clip-score').textContent = 'Highest-scoring clip in the archive · ' +
      date(clip.date) + ' · confidence score ' + clip.score.toFixed(3);
    get('clip-note').textContent = (bat ? 'We play this recording at one tenth of its original speed so you can hear the bat calls. ' :
      clip.batRecorder ? 'We recorded this call on the bat recorder, so it falls outside the bird survey totals. ' : '') +
      'This example comes from the full archive and stays available when you change the survey dates or confidence threshold.';
    get('waterfall').src = base + '.webp';
    get('waterfall').alt = 'Waveform and frequency spectrum of the candidate ' + name + ' call';
    get('frequency').textContent = bat ? '144 kHz' : '12 kHz';
    get('time-scale').textContent = '0 s';
    const end = document.createElement('span');
    end.textContent = clip.seconds + ' s';
    get('time-scale').append(end);
    progress();
  }

  function seasonal(name) {
    get('season-label').textContent = (name || (bat ? 'All bat species' : 'All bird species')) +
      ' · events per recorded hour across all surveys';
    const rows = surveys.map(s => {
      const count = name ? sum(s.events[name] || {}) :
        Object.values(s.events).reduce((n, counts) => n + sum(counts), 0);
      const effort = sum(s.hours);
      return {dates:s.dates, count, effort, rate:count / effort};
    });
    const peak = Math.max(...rows.map(row => row.rate));
    const chart = get('seasonal');
    chart.replaceChildren();
    for (const row of rows) {
      const line = document.createElement('div');
      line.innerHTML = '<span></span><div><i></i></div><strong></strong><small></small>';
      line.firstChild.textContent = range(row.dates);
      line.querySelector('i').style.width = (peak ? 100 * row.rate / peak : 0) + '%';
      line.querySelector('strong').textContent = row.rate.toFixed(2);
      line.lastChild.textContent = number(row.count) + ' events / ' + row.effort.toFixed(1) + ' h';
      chart.append(line);
    }
  }

  function evidence(name) {
    const groups = window.woodSurveys.overlap;
    const group = groups[name];
    const ranked = [...ranking.children].map(row => row.value);
    let labels = ranked.slice(0, 8);
    if (bat) {
      labels = ranked.sort((a,b) => (groups[a] || 'zz').localeCompare(groups[b] || 'zz'));
      if (name) labels = group ? Object.keys(groups).filter(n => groups[n] === group) : [];
    }
    if (name) labels = [name, ...labels.filter(n => n !== name)].slice(0, bat ? Infinity : 8);
    get('evidence-title').textContent = bat ? 'Nightly evidence and acoustic overlap' : 'Daily evidence and uncertainty';
    get('comparison').textContent = 'Each column represents one recording day. Read across a row to see how consistently we detected a bird species and how strongly the calls support its identification.';
    if (bat) {
      get('comparison').textContent = name && !group
        ? 'Each column represents one survey night. The analysis does not group this species with any others for comparison.'
        : 'Some bat species produce very similar calls. We have grouped these species together so you can compare detections from the same night. Where two species appear together, both may have been present, or the detector may have attributed calls from one species to both.';
    }
    const table = get('matrix');
    table.replaceChildren();
    const days = selected.flatMap(s => s.dates.map(day => ({day, daily:s.daily})));
    const header = table.createTHead().insertRow();
    function heading(row, text, scope) {
      const cell = document.createElement('th');
      cell.scope = scope;
      cell.textContent = text;
      row.append(cell);
      return cell;
    }
    heading(header, bat ? 'Survey night' : 'Recording day', 'col');
    for (const {day} of days) heading(header, date(day).split(' ').slice(0,2).join(' '), 'col');
    let previous, initial;
    const body = table.createTBody();
    for (const label of labels) {
      const category = groups[label] || 'No assigned overlap group';
      if (bat && category !== previous) {
        const title = heading(body.insertRow(), category, 'colgroup');
        title.colSpan = days.length + 1;
        title.className = 'category';
        title.textContent = category.replace(/^other /, '');
        previous = category;
      }
      const row = body.insertRow();
      heading(row, label, 'row');
      for (const {day,daily} of days) {
        const item = daily[label]?.[day];
        const button = document.createElement('button');
        button.className = item ? item.level : 'none';
        const score = item && (item.uncertainty < .001 ? 'below 0.001' : item.uncertainty.toFixed(3));
        const detail = label + ' · ' + date(day) + ' · ' + (item ?
          item.level + ' evidence · uncertainty ' + score + ' · ' + item.count +
          (item.count === 1 ? ' event' : ' events') : 'No event meets the selected threshold');
        button.setAttribute('aria-label', detail);
        function inspect() {
          table.querySelector('.current')?.classList.remove('current');
          button.classList.add('current');
          get('cell-detail').textContent = detail;
        }
        button.onfocus = button.onmouseenter = button.onclick = inspect;
        row.insertCell().append(button);
        if (item && !initial) initial = inspect;
      }
    }
    get('cell-detail').textContent = 'No events meet this threshold for the selected dates.';
    if (initial) initial();
  }

  function plot() {
    get('selection-note').hidden = !species.value || Boolean(events[species.value]);
    listen(species.value);
    seasonal(species.value);
    evidence(species.value);
    for (const row of ranking.children) {
      row.setAttribute('aria-pressed', row.value === species.value);
    }
    const counts = species.value ? events[species.value] || {} : totals;
    const chart = get('hourly');
    chart.replaceChildren();
    const rates = Object.keys(hours).map(hour => ({
      hour, count: counts[hour] || 0, rate: (counts[hour] || 0) / hours[hour]
    }));
    const peak = Math.max(...rates.map(r => r.rate));
    for (const {hour, count, rate} of rates) {
      const bar = document.createElement('button');
      const label = hour.padStart(2, '0');
      const value = rate > 0 && rate < 0.1 ? '<0.1' : rate.toFixed(1);
      const detail = label + ':00 UTC · ' + number(count) + ' events in ' +
        hours[hour].toFixed(2) + ' recorded hours · ' + value + ' per hour';
      bar.setAttribute('aria-label', detail);
      bar.innerHTML = '<span></span><i></i><strong></strong>';
      bar.firstChild.textContent = value;
      bar.querySelector('i').style.height = (peak ? 76 * rate / peak : 0) + '%';
      bar.lastChild.textContent = label;
      function inspect() {
        chart.querySelector('.active')?.classList.remove('active');
        bar.classList.add('active');
        get('hour-detail').textContent = detail;
      }
      bar.onmouseenter = bar.onfocus = bar.onclick = inspect;
      chart.append(bar);
      if (rate === peak && !chart.querySelector('.active')) inspect();
    }
  }

  groups.forEach(button => button.onclick = () => chooseGroup(button.dataset.group));
  confidence.oninput = applyConfidence;
  get('reset-confidence').onclick = () => {
    confidence.value = confidence.min;
    applyConfidence();
  };
  period.onchange = update;
  species.onchange = plot;
  chooseGroup('birds');
  get('surveys').hidden = false;
})();

/**
 * Система анализа разговоров — клиентская логика и единый модуль веб-аналитики
 *
 * Поддерживаемые системы аналитики (подключаются в <head> файла index.html):
 * 1. Яндекс Метрика: window.ym(counterId, 'reachGoal', eventName, params)
 * 2. Google Analytics 4: window.gtag('event', eventName, params)
 * 3. VK Пиксель / VK Реклама: window.VK.Goal(...) и window._tmr.push(...)
 */

// При подключении реальных счётчиков можно указать их ID здесь (либо они определятся автоматически)
window.YM_COUNTER_ID = window.YM_COUNTER_ID || null;
window.VK_PIXEL_ID = window.VK_PIXEL_ID || null;

/**
 * Единая безопасная функция отправки событий микро- и макро-конверсий
 * @param {string} eventName - название цели (demo_timestamp_click, calc_interact, pricing_select, form_start, lead_submit)
 * @param {Record<string, any>} [params={}] - дополнительные параметры события
 */
function trackEvent(eventName, params = {}) {
  const payload = {
    ...params,
    page_hash: window.location.hash || '#top',
    timestamp_iso: new Date().toISOString()
  };

  const deliveryStatus = {
    yandex_metrika: false,
    ga4: false,
    vk_pixel: false
  };

  // 1. Яндекс Метрика
  try {
    if (typeof window.ym === 'function') {
      const detectedCounters =
        window.Ya &&
        window.Ya._metrika &&
        typeof window.Ya._metrika.counters === 'function'
          ? window.Ya._metrika.counters()
          : [];
      const counterId =
        window.YM_COUNTER_ID ||
        (detectedCounters[0] && detectedCounters[0].id) ||
        'YM_COUNTER_ID';

      window.ym(counterId, 'reachGoal', eventName, payload);
      deliveryStatus.yandex_metrika = true;
    }
  } catch (err) {
    console.warn('[Analytics] Ошибка отправки в Яндекс Метрику:', err);
  }

  // 2. Google Analytics 4
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, payload);
      deliveryStatus.ga4 = true;
    }
  } catch (err) {
    console.warn('[Analytics] Ошибка отправки в Google Analytics 4:', err);
  }

  // 3. VK Пиксель (VK.Goal и Top.Mail.Ru / VK Реклама _tmr)
  try {
    if (window.VK && typeof window.VK.Goal === 'function') {
      window.VK.Goal('conversion', { event: eventName, ...payload });
      deliveryStatus.vk_pixel = true;
    }
    if (window._tmr && typeof window._tmr.push === 'function') {
      window._tmr.push({
        type: 'reachGoal',
        id: window.VK_PIXEL_ID || 'VK_PIXEL_ID',
        goal: eventName,
        params: payload
      });
      deliveryStatus.vk_pixel = true;
    }
  } catch (err) {
    console.warn('[Analytics] Ошибка отправки в VK Пиксель:', err);
  }

  // Логирование в консоль для удобной отладки воронки
  console.log(`[Analytics] Event "${eventName}"`, {
    params: payload,
    counters_active: deliveryStatus
  });
}

window.trackEvent = trackEvent;

document.addEventListener('DOMContentLoaded', () => {
  initStickyHeaderAndDrawer();
  initInteractivePlayerDemo();
  initSegmentTabs();
  initSavingsCalculator();
  initPricingFunnel();
  initFaqAccordion();
  initLeadForm();
  initPrivacyModal();
});

/* ==========================================================================
   1. STICKY HEADER & MOBILE MENU
   ========================================================================== */
function initStickyHeaderAndDrawer() {
  const header = document.querySelector('.site-header');
  const menuToggle = document.getElementById('menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');

  const updateScrollState = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 12);
  };

  updateScrollState();
  window.addEventListener('scroll', updateScrollState, { passive: true });

  if (menuToggle && mobileDrawer) {
    const closeDrawer = () => {
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', 'Открыть меню');
      mobileDrawer.hidden = true;
    };

    menuToggle.addEventListener('click', () => {
      const isExpanded = menuToggle.getAttribute('aria-expanded') === 'true';
      if (isExpanded) {
        closeDrawer();
      } else {
        menuToggle.setAttribute('aria-expanded', 'true');
        menuToggle.setAttribute('aria-label', 'Закрыть меню');
        mobileDrawer.hidden = false;
      }
    });

    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeDrawer);
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 1080 && !mobileDrawer.hidden) {
        closeDrawer();
      }
    });
  }
}

/* ==========================================================================
   2 & 3. HERO TIMECODE JUMPS & INTERACTIVE PLAYER DEMO
   ========================================================================== */
function initInteractivePlayerDemo() {
  const TOTAL_SECONDS = 3120; // 00:52:00
  const segments = [
    {
      index: 0,
      timecode: '00:04:12',
      seconds: 252,
      speaker: 'Алексей Громов · Технический директор',
      topic: 'budget_and_hardware'
    },
    {
      index: 1,
      timecode: '00:18:45',
      seconds: 1125,
      speaker: 'Марина Ковалёва · Руководитель службы ИБ',
      topic: 'security_152fz'
    },
    {
      index: 2,
      timecode: '00:42:15',
      seconds: 2535,
      speaker: 'Игорь Сафонов · Руководитель проекта',
      topic: 'pilot_rollout'
    }
  ];

  const timestampBtns = Array.from(document.querySelectorAll('.demo-timestamp-btn'));
  const transcriptEntries = Array.from(document.querySelectorAll('.transcript-entry'));
  const timelineMarkers = Array.from(document.querySelectorAll('.timeline-marker'));
  const progressFill = document.getElementById('demo-progress-fill');
  const progressThumb = document.getElementById('demo-progress-thumb');
  const currentTimeEl = document.getElementById('demo-current-time');
  const speakerNameEl = document.getElementById('demo-speaker-name');
  const timelineEl = document.getElementById('demo-timeline');
  const playToggleBtn = document.getElementById('demo-play-toggle');
  const speedBtn = document.getElementById('demo-speed-btn');

  if (!timestampBtns.length || !progressFill || !progressThumb) return;

  let currentSeconds = segments[0].seconds;
  let activeSegmentIndex = 0;
  let isPlaying = false;
  let playTimer = null;
  const speeds = [1.0, 1.25, 1.5, 2.0];
  let speedIndex = 0;

  const formatSeconds = (sec) => {
    const clamped = Math.max(0, Math.min(TOTAL_SECONDS, Math.floor(sec)));
    const hrs = String(Math.floor(clamped / 3600)).padStart(2, '0');
    const mins = String(Math.floor((clamped % 3600) / 60)).padStart(2, '0');
    const secs = String(clamped % 60).padStart(2, '0');
    return `${hrs}:${mins}:${secs}`;
  };

  const findNearestSegmentIndex = (sec) => {
    let bestIdx = 0;
    let bestDiff = Infinity;
    segments.forEach((seg, idx) => {
      const diff = Math.abs(seg.seconds - sec);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = idx;
      }
    });
    return bestIdx;
  };

  const syncPlayerUI = (seconds, highlightIdx) => {
    currentSeconds = Math.max(0, Math.min(TOTAL_SECONDS, seconds));
    const percent = ((currentSeconds / TOTAL_SECONDS) * 100).toFixed(2);
    const formatted = formatSeconds(currentSeconds);

    progressFill.style.width = `${percent}%`;
    progressThumb.style.left = `${percent}%`;

    if (currentTimeEl) {
      currentTimeEl.textContent = formatted;
    }

    if (timelineEl) {
      timelineEl.setAttribute('aria-valuenow', String(Math.round(currentSeconds)));
      timelineEl.setAttribute('aria-valuetext', formatted);
    }

    if (typeof highlightIdx === 'number' && segments[highlightIdx]) {
      activeSegmentIndex = highlightIdx;
      const seg = segments[highlightIdx];

      if (speakerNameEl) {
        speakerNameEl.textContent = seg.speaker;
      }

      timestampBtns.forEach((btn, idx) => {
        const active = idx === highlightIdx;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });

      transcriptEntries.forEach((entry, idx) => {
        entry.classList.toggle('is-highlighted', idx === highlightIdx);
      });

      timelineMarkers.forEach((marker, idx) => {
        marker.classList.toggle('is-active', idx === highlightIdx);
      });
    }
  };

  const stopPlayback = () => {
    isPlaying = false;
    if (playToggleBtn) {
      playToggleBtn.classList.remove('is-playing');
    }
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
    }
  };

  const startPlayback = () => {
    if (currentSeconds >= TOTAL_SECONDS) {
      currentSeconds = segments[0].seconds;
    }
    isPlaying = true;
    if (playToggleBtn) {
      playToggleBtn.classList.add('is-playing');
    }
    if (playTimer) clearInterval(playTimer);

    playTimer = setInterval(() => {
      const nextSec = currentSeconds + speeds[speedIndex];
      if (nextSec >= TOTAL_SECONDS) {
        syncPlayerUI(TOTAL_SECONDS, activeSegmentIndex);
        stopPlayback();
        return;
      }
      // Автоматически переключаем подсветку при прохождении следующего таймкода
      let matchedIdx = activeSegmentIndex;
      for (let i = segments.length - 1; i >= 0; i--) {
        if (nextSec >= segments[i].seconds - 5) {
          matchedIdx = i;
          break;
        }
      }
      syncPlayerUI(nextSec, matchedIdx);
    }, 1000);
  };

  // Клики по 3 пунктам итогов с классом .demo-timestamp-btn (Микро-цель #1)
  timestampBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.index || 0);
      const targetSeg = segments[idx] || segments[0];
      syncPlayerUI(targetSeg.seconds, idx);

      trackEvent('demo_timestamp_click', {
        timecode: targetSeg.timecode,
        seconds: targetSeg.seconds,
        topic: targetSeg.topic,
        item_index: idx + 1
      });
    });
  });

  // Переход из карточек первого экрана к соответствующему таймкоду в демо
  document.querySelectorAll('.hero-timecode-jump').forEach((jumpLink) => {
    jumpLink.addEventListener('click', () => {
      const idx = Number(jumpLink.dataset.jumpIndex || 0);
      if (timestampBtns[idx]) {
        timestampBtns[idx].click();
      }
    });
  });

  // Клик по полосе прогресса плеера
  if (timelineEl) {
    timelineEl.addEventListener('click', (e) => {
      const rect = timelineEl.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const targetSec = Math.round(ratio * TOTAL_SECONDS);
      const nearestIdx = findNearestSegmentIndex(targetSec);
      syncPlayerUI(targetSec, nearestIdx);
    });

    timelineEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const nextSec = Math.min(TOTAL_SECONDS, currentSeconds + 30);
        syncPlayerUI(nextSec, findNearestSegmentIndex(nextSec));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevSec = Math.max(0, currentSeconds - 30);
        syncPlayerUI(prevSec, findNearestSegmentIndex(prevSec));
      }
    });
  }

  // Play / Pause и скорость воспроизведения
  if (playToggleBtn) {
    playToggleBtn.addEventListener('click', () => {
      if (isPlaying) {
        stopPlayback();
      } else {
        startPlayback();
      }
    });
  }

  if (speedBtn) {
    speedBtn.addEventListener('click', () => {
      speedIndex = (speedIndex + 1) % speeds.length;
      speedBtn.textContent = `${speeds[speedIndex].toFixed(speeds[speedIndex] % 1 === 0 ? 1 : 2)}×`;
      if (isPlaying) {
        startPlayback();
      }
    });
  }
}

/* ==========================================================================
   4. SEGMENTS SWITCHER (B2B / B2C TABS)
   ========================================================================== */
function initSegmentTabs() {
  const tabs = Array.from(document.querySelectorAll('.segment-tab'));
  const panels = Array.from(document.querySelectorAll('.segment-panel'));
  if (!tabs.length || !panels.length) return;

  const activateTab = (targetTab, shouldFocus = false) => {
    tabs.forEach((tab) => {
      const isSelected = tab === targetTab;
      tab.classList.toggle('is-active', isSelected);
      tab.setAttribute('aria-selected', String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
    });

    const targetPanelId = targetTab.getAttribute('aria-controls');
    panels.forEach((panel) => {
      const isMatch = panel.id === targetPanelId;
      panel.classList.toggle('is-active', isMatch);
      panel.hidden = !isMatch;
    });

    if (shouldFocus) {
      targetTab.focus();
    }
  };

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => activateTab(tab, false));

    tab.addEventListener('keydown', (e) => {
      let nextIdx = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') nextIdx = 0;
      if (e.key === 'End') nextIdx = tabs.length - 1;

      if (nextIdx !== null) {
        e.preventDefault();
        activateTab(tabs[nextIdx], true);
      }
    });
  });
}

/* ==========================================================================
   5. TIME SAVINGS CALCULATOR
   ========================================================================== */
function initSavingsCalculator() {
  const callsInput = document.getElementById('calc-calls');
  const durationInput = document.getElementById('calc-duration');
  const callsOut = document.getElementById('calc-calls-out');
  const durationOut = document.getElementById('calc-duration-out');
  const savedHoursEl = document.getElementById('calc-hours-saved');
  const daysEqEl = document.getElementById('calc-days-equivalent');
  const manualHoursEl = document.getElementById('calc-manual-hours');
  const aiHoursEl = document.getElementById('calc-ai-hours');
  const calcBtn = document.getElementById('btn-calc-run');

  if (!callsInput || !durationInput) return;

  const pluralizeMeetings = (n) => {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `${n} встреча`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${n} встречи`;
    return `${n} встреч`;
  };

  const formatRuDecimal = (value) => value.toFixed(1).replace('.', ',');

  const updateRangeProgress = (input) => {
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const val = Number(input.value || 0);
    const pct = ((val - min) / (max - min)) * 100;
    input.style.setProperty('--range-progress', `${pct.toFixed(1)}%`);
  };

  const computeSavings = () => {
    const callsPerWeek = Number(callsInput.value);
    const avgDurationMin = Number(durationInput.value);
    const weeksPerMonth = 4.3;

    updateRangeProgress(callsInput);
    updateRangeProgress(durationInput);

    if (callsOut) callsOut.textContent = pluralizeMeetings(callsPerWeek);
    if (durationOut) durationOut.textContent = `${avgDurationMin} мин`;

    // Ручная расшифровка, поиск цитат и оформление итогов ~35% от времени записи
    const totalCallMinutesMonth = callsPerWeek * avgDurationMin * weeksPerMonth;
    const manualMinutesMonth = totalCallMinutesMonth * 0.35;

    // Проверка готового ИИ-протокола и таймкодов ~5% от длительности (но не менее 2,5 мин на встречу)
    const reviewPerCallMin = Math.max(2.5, avgDurationMin * 0.05);
    const aiMinutesMonth = callsPerWeek * weeksPerMonth * reviewPerCallMin;

    const savedHours = Math.max(0.5, (manualMinutesMonth - aiMinutesMonth) / 60);
    const manualHours = manualMinutesMonth / 60;
    const aiHours = aiMinutesMonth / 60;
    const savedWorkDays = savedHours / 8;

    if (savedHoursEl) savedHoursEl.textContent = formatRuDecimal(savedHours);
    if (manualHoursEl) manualHoursEl.textContent = `${formatRuDecimal(manualHours)} ч/мес`;
    if (aiHoursEl) aiHoursEl.textContent = `${formatRuDecimal(aiHours)} ч/мес`;

    if (daysEqEl) {
      daysEqEl.innerHTML = `Это <strong>${formatRuDecimal(savedWorkDays)} полных рабочих дня</strong> ежемесячно без ручной расшифровки и переслушивания.`;
    }

    return {
      calls_per_week: callsPerWeek,
      avg_duration_min: avgDurationMin,
      hours_saved_month: Number(savedHours.toFixed(1))
    };
  };

  // Инициализация стартовых значений
  computeSavings();

  // Мгновенный пересчёт при движении ползунка
  callsInput.addEventListener('input', computeSavings);
  durationInput.addEventListener('input', computeSavings);

  // Отправка микро-конверсии calc_interact при фиксации ползунка или клике на кнопку
  const handleCalcTrack = (triggerSource) => {
    const metrics = computeSavings();
    trackEvent('calc_interact', {
      ...metrics,
      trigger: triggerSource
    });
  };

  callsInput.addEventListener('change', () => handleCalcTrack('calls_slider'));
  durationInput.addEventListener('change', () => handleCalcTrack('duration_slider'));

  if (calcBtn) {
    calcBtn.addEventListener('click', () => {
      handleCalcTrack('calc_button');
      if (savedHoursEl) {
        savedHoursEl.animate(
          [
            { transform: 'scale(1)' },
            { transform: 'scale(1.06)' },
            { transform: 'scale(1)' }
          ],
          { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }
    });
  }
}

/* ==========================================================================
   7. PRICING SELECTION -> COMPOSITE GOAL STEP 1
   ========================================================================== */
function initPricingFunnel() {
  const btnB2C = document.getElementById('btn-plan-b2c');
  const btnB2B = document.getElementById('btn-plan-b2b');
  const heroTrialBtn = document.getElementById('btn-hero-trial');
  const formatSelect = document.getElementById('select-format');
  const banner = document.getElementById('selected-plan-banner');
  const bannerText = document.getElementById('selected-plan-text');
  const formSection = document.getElementById('section-form');
  const nameInput = document.getElementById('input-name');

  const applyFormatToForm = (formatValue, bannerLabel) => {
    // Если форма уже была отправлена (#thanks), возвращаем её к активному виду
    const leadForm = document.getElementById('lead-form');
    const thanksView = document.getElementById('thanks-view');
    if (leadForm && thanksView && !thanksView.hidden) {
      thanksView.hidden = true;
      leadForm.hidden = false;
    }

    if (formatSelect) {
      formatSelect.value = formatValue;
    }
    if (banner && bannerText) {
      bannerText.textContent = bannerLabel;
      banner.hidden = false;
    }
    if (formSection) {
      formSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => {
        if (nameInput) nameInput.focus({ preventScroll: true });
      }, 550);
    }
  };

  if (btnB2C) {
    btnB2C.addEventListener('click', () => {
      trackEvent('pricing_select', {
        plan: 'b2c_pc',
        plan_title: 'Для частного специалиста (ПК)',
        price_rub: 990,
        funnel_step: 1
      });
      applyFormatToForm('pc_14_days', 'Выбран тариф: Для частного специалиста — тест на ПК 14 дней');
    });
  }

  if (btnB2B) {
    btnB2B.addEventListener('click', () => {
      trackEvent('pricing_select', {
        plan: 'b2b_server',
        plan_title: 'Серверная версия (организации)',
        price_rub: 6000,
        funnel_step: 1
      });
      applyFormatToForm('company_pilot_1m', 'Выбран тариф: Серверная версия — бесплатный пилот на 1 месяц');
    });
  }

  if (heroTrialBtn && formatSelect) {
    heroTrialBtn.addEventListener('click', () => {
      formatSelect.value = 'pc_14_days';
    });
  }
}

/* ==========================================================================
   8. FAQ ACCORDION
   ========================================================================== */
function initFaqAccordion() {
  const triggers = Array.from(document.querySelectorAll('.faq-trigger'));

  triggers.forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const isExpanded = trigger.getAttribute('aria-expanded') === 'true';
      const panelId = trigger.getAttribute('aria-controls');
      const panel = panelId ? document.getElementById(panelId) : null;

      trigger.setAttribute('aria-expanded', String(!isExpanded));
      if (panel) {
        panel.hidden = isExpanded;
      }
    });
  });
}

/* ==========================================================================
   9. LEAD FORM -> COMPOSITE GOAL STEP 2 (form_start) & STEP 3 (lead_submit + #thanks)
   ========================================================================== */
function initLeadForm() {
  const form = document.getElementById('lead-form');
  const nameInput = document.getElementById('input-name');
  const emailInput = document.getElementById('input-email');
  const formatSelect = document.getElementById('select-format');
  const consentInput = document.getElementById('input-consent');

  const errorName = document.getElementById('error-name');
  const errorEmail = document.getElementById('error-email');
  const errorConsent = document.getElementById('error-consent');

  const thanksView = document.getElementById('thanks-view');
  const thanksEmail = document.getElementById('thanks-email');
  const thanksFormat = document.getElementById('thanks-format');
  const resetBtn = document.getElementById('btn-thanks-reset');

  if (!form || !nameInput || !emailInput || !formatSelect || !consentInput) return;

  let hasStartedForm = false;

  // Шаг 2 составной цели: первый фокус в любом поле формы заявки
  form.addEventListener('focusin', (e) => {
    if (hasStartedForm) return;
    if (e.target.matches('input, select')) {
      hasStartedForm = true;
      trackEvent('form_start', {
        first_field: e.target.name || e.target.id,
        selected_format: formatSelect.value,
        funnel_step: 2
      });
    }
  });

  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

  const clearFieldError = (input, errorEl) => {
    input.classList.remove('is-invalid');
    if (errorEl) errorEl.hidden = true;
  };

  nameInput.addEventListener('input', () => clearFieldError(nameInput, errorName));
  emailInput.addEventListener('input', () => clearFieldError(emailInput, errorEmail));
  consentInput.addEventListener('change', () => {
    if (consentInput.checked && errorConsent) errorConsent.hidden = true;
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    let isValid = true;
    const nameVal = nameInput.value.trim();
    const emailVal = emailInput.value.trim();
    const formatVal = formatSelect.value;
    const formatText = formatSelect.options[formatSelect.selectedIndex].text;

    if (nameVal.length < 2) {
      nameInput.classList.add('is-invalid');
      if (errorName) errorName.hidden = false;
      isValid = false;
    } else {
      clearFieldError(nameInput, errorName);
    }

    if (!isValidEmail(emailVal)) {
      emailInput.classList.add('is-invalid');
      if (errorEmail) errorEmail.hidden = false;
      isValid = false;
    } else {
      clearFieldError(emailInput, errorEmail);
    }

    if (!consentInput.checked) {
      if (errorConsent) errorConsent.hidden = false;
      isValid = false;
    } else if (errorConsent) {
      errorConsent.hidden = true;
    }

    if (!isValid) {
      const firstInvalid = form.querySelector('.is-invalid') || (!consentInput.checked ? consentInput : null);
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    // Успешная валидация -> переход на #thanks и отправка макро-цели lead_submit (Шаг 3 составной цели)
    window.location.hash = 'thanks';

    trackEvent('lead_submit', {
      format: formatVal,
      format_label: formatText,
      target_hash: '#thanks',
      funnel_step: 3
    });

    if (thanksEmail) thanksEmail.textContent = emailVal;
    if (thanksFormat) thanksFormat.textContent = formatText;

    form.hidden = true;
    if (thanksView) {
      thanksView.hidden = false;
    }
  });

  // Сброс для повторного тестирования воронки
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      form.reset();
      hasStartedForm = false;
      const banner = document.getElementById('selected-plan-banner');
      if (banner) banner.hidden = true;
      if (thanksView) thanksView.hidden = true;
      form.hidden = false;

      if (window.location.hash === '#thanks') {
        history.replaceState(null, '', `${window.location.pathname}${window.location.search}#section-form`);
      }
      nameInput.focus();
    });
  }
}

/* ==========================================================================
   10. PRIVACY POLICY MODAL
   ========================================================================== */
function initPrivacyModal() {
  const modal = document.getElementById('privacy-modal');
  const openBtns = document.querySelectorAll('[data-open-privacy]');
  const closeBtn = document.getElementById('btn-close-privacy');
  const acceptBtn = document.getElementById('btn-accept-privacy');

  if (!modal) return;

  let lastTrigger = null;

  const openModal = (triggerEl) => {
    lastTrigger = triggerEl || document.activeElement;
    if (typeof modal.showModal === 'function') {
      modal.showModal();
    } else {
      modal.setAttribute('open', '');
    }
  };

  const closeModal = () => {
    if (typeof modal.close === 'function' && modal.open) {
      modal.close();
    } else {
      modal.removeAttribute('open');
    }
    if (lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus();
    }
  };

  openBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openModal(btn);
    });
  });

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (acceptBtn) acceptBtn.addEventListener('click', closeModal);

  // Закрытие по клику на подложку (backdrop)
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });
}

/**
 * EcoSort AI - Frontend App
 * Handles navigation, image upload/preview, and prediction UI.
 *
 * BACKEND CONNECTION (FastAPI):
 * When your backend is ready, set API_BASE_URL to your FastAPI server address.
 * The frontend sends a POST request to: `${API_BASE_URL}/predict`
 * with multipart/form-data containing the image file in the "file" field.
 *
 * Expected JSON response example:
 * {
 *   "class": "glass",          // or "prediction" / "label"
 *   "confidence": 0.964         // 0-1 or 0-100
 * }
 *
 * If your endpoint or field names differ, update the CONFIG section below.
 */
(function () {
  'use strict';

  // ----------------------------
  // CONFIG (edit when backend is ready)
  // ----------------------------
  const CONFIG = {
    // Change this to your FastAPI URL, e.g. "http://127.0.0.1:8000"
    API_BASE_URL: 'http://127.0.0.1:8000',
    PREDICT_ENDPOINT: '/predict',
    FILE_FIELD_NAME: 'file',
    // Set to true to use a local demo prediction when backend is not running.
    DEMO_MODE: false
  };

  // ----------------------------
  // Recycling recommendations
  // ----------------------------
  const RECOMMENDATIONS = {
    cardboard: {
      label: 'Cardboard',
      icon: 'box',
      summary: 'Cardboard is widely recyclable when it is clean and dry.',
      tips: [
        'Flatten boxes to save space in the recycling bin.',
        'Remove tape, labels, and plastic packaging when possible.',
        'Keep it dry and clean. Food-soiled cardboard (like greasy pizza boxes) should go to trash or compost if accepted locally.',
        'Place flattened cardboard in the paper/cardboard recycling bin.'
      ]
    },
    glass: {
      label: 'Glass',
      icon: 'bottle',
      summary: 'Glass can be recycled many times without losing quality.',
      tips: [
        'Rinse bottles or jars to remove food or liquid residue.',
        'Remove caps or lids if your local recycling rules require it.',
        'Do not mix broken glass with regular recycling unless your local center allows it.',
        'Place clean glass containers in the glass recycling bin, or reuse jars at home.'
      ]
    },
    metal: {
      label: 'Metal',
      icon: 'can',
      summary: 'Metal items like aluminum and steel cans are highly recyclable.',
      tips: [
        'Rinse cans to remove food residue and let them dry.',
        'Crush cans if needed to save space (only if your local rules allow).',
        'Keep metal items clean and separate from general trash.',
        'Place aluminum/steel cans in the metal recycling bin.'
      ]
    },
    paper: {
      label: 'Paper',
      icon: 'paper',
      summary: 'Clean paper can be recycled into new paper products.',
      tips: [
        'Keep paper clean and dry before recycling.',
        'Recycle newspapers, office paper, and magazines.',
        'Avoid recycling paper contaminated with oil, food, or chemicals.',
        'Shred sensitive documents if needed, then recycle according to local rules.'
      ]
    },
    plastic: {
      label: 'Plastic',
      icon: 'plastic',
      summary: 'Some plastics are recyclable, but it depends on the type and local rules.',
      tips: [
        'Check the recycling symbol/number on the item (e.g., #1 PET, #2 HDPE).',
        'Rinse the container and remove food or liquid residue.',
        'Remove caps or labels if required by your local recycling center.',
        'Recycle only plastic types accepted in your area; otherwise dispose responsibly.'
      ]
    },
    trash: {
      label: 'Trash',
      icon: 'trash',
      summary: 'This item may not be recyclable through regular curbside recycling.',
      tips: [
        'Place it in the general waste bin if it cannot be recycled locally.',
        'Do not put non-recyclable items in recycling bins (it can contaminate other recyclables).',
        'If it contains hazardous material (batteries, chemicals, e-waste), use a special disposal center.',
        'Consider reducing similar waste in the future by choosing reusable alternatives.'
      ]
    }
  };

  // ----------------------------
  // Helpers
  // ----------------------------
  function byId(id) {
    return document.getElementById(id);
  }

  function normalizeLabel(label) {
    if (!label) return '';
    return String(label).trim().toLowerCase();
  }

  function formatPercent(value) {
    if (value === null || value === undefined || isNaN(value)) return null;
    let num = Number(value);
    // Accept 0-1 or 0-100
    if (num <= 1) num = num * 100;
    num = Math.max(0, Math.min(100, num));
    return num;
  }

  function getRecommendation(label) {
    const key = normalizeLabel(label);
    return RECOMMENDATIONS[key] || {
      label: label ? String(label) : 'Unknown',
      icon: 'trash',
      summary: 'The item was detected, but no specific recycling rule is available for this label.',
      tips: [
        'Check your local recycling guidelines for the correct disposal method.',
        'Keep recyclable items clean and dry before disposal.',
        'When in doubt, use the general waste bin to avoid contaminating recyclables.'
      ]
    };
  }

  function getIconSvg(type) {
    const icons = {
      box: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/></svg>',
      bottle: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 2h8l1 3v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5l1-3z"/><path d="M7 8h10"/></svg>',
      can: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 7V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v2"/><path d="M5 7h14v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7z"/><path d="M9 11v5M15 11v5"/></svg>',
      paper: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7l-5-5z"/><path d="M14 2v5h5M9 13h6M9 17h4"/></svg>',
      plastic: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 2h4l1 2h2v3l-1 13H8L7 7V4h2l1-2z"/><path d="M9 9h6"/></svg>',
      trash: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13"/></svg>'
    };
    return icons[type] || icons.trash;
  }

  // ----------------------------
  // Mobile nav
  // ----------------------------
  function initNav() {
    const toggle = byId('menuToggle');
    const nav = byId('mainNav');
    if (!toggle || !nav) return;

    toggle.addEventListener('click', function () {
      const isOpen = nav.classList.toggle('is-open');
      toggle.classList.toggle('is-open', isOpen);
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
    });

    // Close menu when clicking a link (mobile)
    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        nav.classList.remove('is-open');
        toggle.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Open menu');
      });
    });

    // Reset on resize to desktop
    let resizeTimer;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        if (window.innerWidth > 860) {
          nav.classList.remove('is-open');
          toggle.classList.remove('is-open');
          toggle.setAttribute('aria-expanded', 'false');
        }
      }, 100);
    });
  }

  // ----------------------------
  // Upload page logic
  // ----------------------------
  function initUploadPage() {
    const dropzone = byId('dropzone');
    const fileInput = byId('fileInput');
    const previewImage = byId('previewImage');
    const dropzoneEmpty = byId('dropzoneEmpty');
    const dropzonePreview = byId('dropzonePreview');
    const removeImageBtn = byId('removeImage');
    const predictBtn = byId('predictBtn');
    const resetBtn = byId('resetBtn');
    const fileBadge = byId('fileBadge');
    const formError = byId('formError');

    // Result elements
    const statusPill = byId('statusPill');
    const resultPlaceholder = byId('resultPlaceholder');
    const resultLoading = byId('resultLoading');
    const resultContent = byId('resultContent');
    const resultError = byId('resultError');
    const resultIcon = byId('resultIcon');
    const resultType = byId('resultType');
    const confidenceValue = byId('confidenceValue');
    const confidenceFill = byId('confidenceFill');
    const confidenceNote = byId('confidenceNote');
    const recommendationTitle = byId('recommendationTitle');
    const recommendationText = byId('recommendationText');
    const recommendationList = byId('recommendationList');
    const resultFootnoteText = byId('resultFootnoteText');
    const errorText = byId('errorText');
    const errorHint = byId('errorHint');

    // Only run on upload page
    if (!dropzone || !fileInput || !predictBtn) return;

    let selectedFile = null;
    let previewUrl = null;

    function setError(message) {
      formError.textContent = message || '';
      formError.classList.toggle('is-visible', Boolean(message));
    }

    function setStatus(text, mode) {
      statusPill.textContent = text;
      statusPill.className = 'status-pill';
      if (mode) statusPill.classList.add('status-pill-' + mode);
    }

    function showResultState(state) {
      resultPlaceholder.style.display = state === 'placeholder' ? 'flex' : 'none';
      resultLoading.style.display = state === 'loading' ? 'flex' : 'none';
      resultContent.style.display = state === 'result' ? 'block' : 'none';
      resultError.style.display = state === 'error' ? 'flex' : 'none';
    }

    function clearPreviewUrl() {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
      }
    }

    function resetResult() {
      showResultState('placeholder');
      setStatus('Waiting for image', null);
      confidenceFill.style.width = '0%';
      confidenceValue.textContent = '0%';
      resultType.textContent = 'â€”';
      resultIcon.innerHTML = '';
      recommendationList.innerHTML = '';
      recommendationText.textContent = '';
      recommendationTitle.textContent = 'How to recycle this item';
      resultFootnoteText.textContent = 'This prediction is generated for guidance. Follow your local recycling rules when available.';
    }

    function clearSelection(opts) {
      const options = opts || {};
      selectedFile = null;
      clearPreviewUrl();
      fileInput.value = '';
      previewImage.removeAttribute('src');
      dropzonePreview.classList.remove('is-visible');
      dropzoneEmpty.style.display = 'flex';
      dropzone.classList.remove('has-file');
      fileBadge.textContent = 'No file selected';
      fileBadge.classList.remove('is-active');
      setError('');
      if (!options.keepResult) resetResult();
    }

    function handleFile(file) {
      setError('');
      if (!file) return;

      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      const maxSize = 10 * 1024 * 1024; // 10MB

      if (!validTypes.includes(file.type)) {
        setError('Please upload a valid image file (JPG, PNG, or WEBP).');
        return;
      }
      if (file.size > maxSize) {
        setError('Image is too large. Please upload an image smaller than 10 MB.');
        return;
      }

      selectedFile = file;
      clearPreviewUrl();
      previewUrl = URL.createObjectURL(file);
      previewImage.src = previewUrl;
      dropzoneEmpty.style.display = 'none';
      dropzonePreview.classList.add('is-visible');
      dropzone.classList.add('has-file');
      fileBadge.textContent = file.name.length > 28 ? file.name.slice(0, 25) + '...' : file.name;
      fileBadge.classList.add('is-active');

      // Reset previous result when a new image is chosen
      resetResult();
      setStatus('Ready to detect', 'ready');
    }

    function showPrediction(predictionLabel, confidence) {
      const rec = getRecommendation(predictionLabel);
      const percent = formatPercent(confidence);

      resultType.textContent = rec.label;
      resultIcon.innerHTML = getIconSvg(rec.icon);

      if (percent !== null) {
        confidenceValue.textContent = percent.toFixed(1) + '%';
        // animate bar
        confidenceFill.style.width = '0%';
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            confidenceFill.style.width = percent.toFixed(1) + '%';
          });
        });
        confidenceNote.textContent = 'Model prediction confidence';
      } else {
        confidenceValue.textContent = 'N/A';
        confidenceFill.style.width = '0%';
        confidenceNote.textContent = 'Confidence score not provided by the model';
      }

      recommendationTitle.textContent = 'How to recycle ' + rec.label.toLowerCase();
      recommendationText.textContent = rec.summary;

      recommendationList.innerHTML = '';
      rec.tips.forEach(function (tip) {
        const li = document.createElement('li');
        li.textContent = tip;
        recommendationList.appendChild(li);
      });

      setStatus('Prediction complete', 'success');
      showResultState('result');
    }

    function showError(message, hint) {
      errorText.textContent = message || 'Something went wrong. Please try again.';
      errorHint.textContent = hint || '';
      errorHint.style.display = hint ? 'block' : 'none';
      setStatus('Prediction failed', 'error');
      showResultState('error');
    }

    async function runPrediction() {
      setError('');

      if (!selectedFile) {
        setError('Please select a garbage image first.');
        dropzone.focus();
        return;
      }

      predictBtn.disabled = true;
      predictBtn.querySelector('.btn-label').textContent = 'Detecting...';
      setStatus('Analyzing...', 'loading');
      showResultState('loading');

      try {
        let data;

        // Try real backend first; if unavailable and DEMO_MODE is on, fall back to demo.
        try {
          data = await requestPrediction(selectedFile);
        } catch (apiErr) {
          if (CONFIG.DEMO_MODE) {
            data = await demoPrediction(selectedFile);
            // Mark as demo in footnote
            resultFootnoteText.textContent = 'Demo result (backend not connected). Connect your FastAPI /predict endpoint to get real model predictions.';
          } else {
            throw apiErr;
          }
        }

        // Support common response shapes
        const label = data.class || data.prediction || data.label || data.predicted_class || data.category;
        const confidence = data.confidence ?? data.score ?? data.probability ?? data.accuracy;

        if (!label) {
          throw new Error('The server response did not include a prediction label.');
        }

        showPrediction(label, confidence);
        if (!(CONFIG.DEMO_MODE && !data._fromBackend)) {
          // real backend
          resultFootnoteText.textContent = 'This prediction is generated for guidance. Follow your local recycling rules when available.';
        }
      } catch (err) {
        console.error('Prediction error:', err);
        const isNetwork = err instanceof TypeError ||
          (err.message && /failed to fetch|network|networkerror/i.test(err.message));
        if (isNetwork) {
          showError(
            'Could not connect to the prediction server.',
            'Start your FastAPI backend and make sure API_BASE_URL in app.js matches it (currently: ' + CONFIG.API_BASE_URL + '). Also enable CORS on the backend for this frontend.'
          );
        } else {
          showError(err.message || 'An unexpected error occurred.', 'Check the backend response format and try again.');
        }
      } finally {
        predictBtn.disabled = false;
        predictBtn.querySelector('.btn-label').textContent = 'Detect Waste Type';
      }
    }

    async function requestPrediction(file) {
      const url = CONFIG.API_BASE_URL.replace(/\/$/, '') + CONFIG.PREDICT_ENDPOINT;
      const formData = new FormData();
      formData.append(CONFIG.FILE_FIELD_NAME, file);

      const response = await fetch(url, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        let detail = '';
        try {
          const errData = await response.json();
          detail = errData.detail || errData.message || errData.error || '';
        } catch (e) {
          // ignore json parse error
        }
        throw new Error(detail || ('Server error (HTTP ' + response.status + '). Please check the backend.'));
      }

      const data = await response.json();
      data._fromBackend = true;
      return data;
    }

    // Demo fallback: picks a plausible label based on filename keywords, otherwise random.
    // This lets the UI be tested before the FastAPI backend is connected.
    async function demoPrediction(file) {
      await new Promise(function (resolve) { setTimeout(resolve, 1400); });

      const name = (file.name || '').toLowerCase();
      const labels = ['cardboard', 'glass', 'metal', 'paper', 'plastic', 'trash'];
      let picked = null;

      for (let i = 0; i < labels.length; i++) {
        if (name.includes(labels[i])) {
          picked = labels[i];
          break;
        }
      }
      if (!picked) {
        // deterministic-ish pick from file size so it feels stable per image
        const idx = (file.size + file.name.length) % labels.length;
        picked = labels[idx];
      }

      // A realistic-looking confidence
      const confidence = 0.86 + ((file.size % 13) / 100);

      return { class: picked, confidence: Math.min(confidence, 0.99), _fromBackend: false };
    }

    // ----------------------------
    // Events
    // ----------------------------
    dropzone.addEventListener('click', function (e) {
      if (e.target.closest('#removeImage')) return;
      fileInput.click();
    });

    dropzone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });

    fileInput.addEventListener('change', function () {
      const file = fileInput.files && fileInput.files[0];
      handleFile(file);
    });

    // Drag and drop
    ['dragenter', 'dragover'].forEach(function (evt) {
      dropzone.addEventListener(evt, function (e) {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach(function (evt) {
      dropzone.addEventListener(evt, function (e) {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove('is-dragover');
      });
    });
    dropzone.addEventListener('drop', function (e) {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      handleFile(file);
    });

    // Prevent browser from opening the file if dropped outside
    window.addEventListener('dragover', function (e) {
      if (e.target.closest && e.target.closest('#dropzone')) return;
      e.preventDefault();
    });
    window.addEventListener('drop', function (e) {
      if (e.target.closest && e.target.closest('#dropzone')) return;
      e.preventDefault();
    });

    removeImageBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      clearSelection();
    });

    resetBtn.addEventListener('click', function () {
      clearSelection();
      fileInput.focus();
    });

    predictBtn.addEventListener('click', runPrediction);

    // Initial state
    resetResult();
  }

  // ----------------------------
  // Init
  // ----------------------------
  document.addEventListener('DOMContentLoaded', function () {
    initNav();
    initUploadPage();
  });
})();


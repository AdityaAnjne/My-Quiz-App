let questions = [];
let currentQ = 0;
let score = 0;
let answered = false;

document.getElementById('gen-btn').addEventListener('click', generateQuiz);
document.getElementById('next-btn').addEventListener('click', nextQuestion);
document.getElementById('restart-btn-quiz').addEventListener('click', restartQuiz);
document.getElementById('restart-btn-result').addEventListener('click', restartQuiz);

document.addEventListener('keydown', function(e) {
  if (e.key === 'Enter' && document.getElementById('setup-panel').style.display !== 'none') {
    generateQuiz();
  }
});

async function generateQuiz() {
  const apiKey     = document.getElementById('api-key').value.trim();
  const topic      = document.getElementById('topic').value.trim();
  const numQ       = document.getElementById('num-q').value;
  const difficulty = document.getElementById('difficulty').value;
  const language   = document.getElementById('language').value;
  const errorBox   = document.getElementById('error-box');

  errorBox.style.display = 'none';

  if (!apiKey) { showError('⚠️ Please enter your Gemini API key first!'); return; }
  if (!topic)  { showError('⚠️ Please enter a topic for the quiz!'); return; }

  document.getElementById('gen-btn').disabled = true;
  document.getElementById('setup-panel').style.display = 'none';
  document.getElementById('loader').style.display = 'block';
  document.getElementById('topic-display').textContent = topic;

  const prompt = `You are a quiz generator. Generate a quiz with exactly ${numQ} multiple choice questions about "${topic}".
Difficulty: ${difficulty}
Language: ${language}

IMPORTANT: Return ONLY a valid JSON array. No markdown, no code blocks, no explanation, no extra text.
Start directly with [ and end with ]

Format:
[{"question":"Q1?","options":["A","B","C","D"],"correct":0,"explanation":"Short reason."},{"question":"Q2?","options":["A","B","C","D"],"correct":1,"explanation":"Short reason."}]

Rules:
- "correct" is the index (0,1,2, or 3) of the correct option
- Keep explanations SHORT (1 sentence only)
- Keep questions SHORT and clear
- No special characters or quotes inside text`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 8192,
            responseMimeType: "application/json"
          }
        })
      }
    );

    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error?.message || 'API Error');
    }

    const data = await res.json();
    let raw = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

    raw = raw.replace(/```json|```/g, '').trim();

    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    if (jsonMatch) raw = jsonMatch[0];

    questions = JSON.parse(raw);

    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error('Invalid quiz format received.');
    }

    currentQ = 0;
    score    = 0;

    document.getElementById('loader').style.display = 'none';
    document.getElementById('quiz-area').style.display = 'block';
    document.getElementById('quiz-heading').textContent = `📚 ${topic} Quiz`;

    renderQuestion();

  } catch (err) {
    document.getElementById('loader').style.display = 'none';
    document.getElementById('setup-panel').style.display = 'block';
    document.getElementById('gen-btn').disabled = false;
    showError('❌ Error: ' + err.message + ' — Please check your API key or try again.');
  }
}

function renderQuestion() {
  answered = false;
  const q       = questions[currentQ];
  const total   = questions.length;
  const letters = ['A', 'B', 'C', 'D'];

  document.getElementById('q-number').textContent = `Question ${currentQ + 1} of ${total}`;
  document.getElementById('q-text').textContent   = q.question;
  document.getElementById('explanation').style.display  = 'none';
  document.getElementById('explanation').textContent    = '';

  const pct = ((currentQ + 1) / total) * 100;
  document.getElementById('progress-fill').style.width  = pct + '%';
  document.getElementById('progress-text').textContent  = `${currentQ + 1} / ${total}`;

  const nextBtn = document.getElementById('next-btn');
  nextBtn.disabled    = true;
  nextBtn.textContent = currentQ === total - 1 ? 'See Results 🏆' : 'Next →';

  const optionsDiv = document.getElementById('options');
  optionsDiv.innerHTML = '';

  q.options.forEach(function(opt, i) {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.innerHTML = `<span class="option-letter">${letters[i]}</span><span>${opt}</span>`;
    btn.addEventListener('click', function() {
      selectAnswer(i, q.correct, q.explanation);
    });
    optionsDiv.appendChild(btn);
  });

  const card = document.getElementById('q-card');
  card.style.animation = 'none';
  card.offsetHeight;
  card.style.animation = 'slideUp 0.4s ease both';
}

function selectAnswer(selected, correct, explanation) {
  if (answered) return;
  answered = true;

  const btns = document.querySelectorAll('.option-btn');

  btns.forEach(function(btn, i) {
    btn.disabled = true;
    if (i === correct) {
      btn.classList.add('correct');
    } else if (i === selected && selected !== correct) {
      btn.classList.add('wrong');
    } else {
      btn.classList.add('dimmed');
    }
  });

  if (selected === correct) score++;

  const expDiv = document.getElementById('explanation');
  expDiv.textContent  = '💡 ' + explanation;
  expDiv.style.display = 'block';

  document.getElementById('next-btn').disabled = false;
}

function nextQuestion() {
  currentQ++;
  if (currentQ >= questions.length) {
    showResult();
  } else {
    renderQuestion();
  }
}

function showResult() {
  document.getElementById('quiz-area').style.display   = 'none';
  document.getElementById('result-area').style.display = 'block';

  const total = questions.length;
  const pct   = Math.round((score / total) * 100);
  const wrong = total - score;

  document.getElementById('score-num').textContent     = pct + '%';
  document.getElementById('score-circle').style.setProperty('--pct', pct + '%');
  document.getElementById('stat-correct').textContent  = score;
  document.getElementById('stat-wrong').textContent    = wrong;
  document.getElementById('stat-total').textContent    = total;

  let title, msg;
  if (pct === 100) {
    title = '🏆 Perfect Score!';
    msg   = 'Amazing! You got everything correct.';
  } else if (pct >= 80) {
    title = '🌟 Excellent!';
    msg   = 'Great performance! Your knowledge is strong.';
  } else if (pct >= 60) {
    title = '👍 Good Job!';
    msg   = 'Nice work! A bit more practice will make it perfect.';
  } else if (pct >= 40) {
    title = '📖 Keep Practicing!';
    msg   = 'Study more on this topic to improve.';
  } else {
    title = '💪 Don’t Give Up!';
    msg   = 'Try again and keep learning.';
  }

  document.getElementById('result-title').textContent = title;
  document.getElementById('result-msg').textContent   = msg;
}

function restartQuiz() {
  questions = [];
  currentQ  = 0;
  score     = 0;
  answered  = false;

  document.getElementById('quiz-area').style.display   = 'none';
  document.getElementById('result-area').style.display = 'none';
  document.getElementById('loader').style.display      = 'none';
  document.getElementById('setup-panel').style.display = 'block';
  document.getElementById('gen-btn').disabled          = false;
  document.getElementById('topic').value               = '';
  document.getElementById('error-box').style.display   = 'none';
}

function showError(msg) {
  const box = document.getElementById('error-box');
  box.textContent    = msg;
  box.style.display  = 'block';
}
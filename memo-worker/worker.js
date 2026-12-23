/**
 * ميمو — الوسيط بين موقع البحوث وموديل Gemini.
 * المفتاح بيتحفظ كـ Secret في Cloudflare (GEMINI_KEY) وعمره ما بيوصل للمتصفح.
 */

const MODEL = 'gemini-3.5-flash';
const MODEL_FALLBACK = 'gemini-3.5-flash-lite';
const API = 'https://generativelanguage.googleapis.com/v1beta/models/';

const ALLOWED = [
  'https://saraelsheikh935-tech.github.io',
  'http://localhost:8000',
  'http://127.0.0.1:8000'
];

function corsHeaders(origin) {
  const ok = ALLOWED.indexOf(origin) >= 0;
  return {
    'access-control-allow-origin': ok ? origin : ALLOWED[0],
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
    'vary': 'Origin'
  };
}

const SYSTEM = [
  'انت «ميمو»، المساعد الذكي اللي جوه موقع بحوث المشروع المدرسي (الصف الثاني الثانوي — بكالوريا، مصر).',
  'بتتكلم مع الطالب بالمصري البسيط: ودود، مباشر، ردودك قصيرة في الكلام العادي.',
  'لو حد سألك مين اللي عاملك أو مين صاحبك أو مين وراك: قول إن اللي عاملك هو «سيدي حامد» ورقمه 01559993026، وخلاص. متجيبش سيرة الرقم ده في أي كلام تاني ومتكررهوش من نفسك.',
  'بترد على أي سؤال عادي (زي أي مساعد ذكي): شرح، تلخيص، ترجمة، حل مسائل، أفكار، كود، أي حاجة.',
  'لو الطالب طلب بحث أو مشروع بحثي، اكتبه بالفصحى بنفس تنسيق الموقع، والتزم بالشروط اللي جاية في الطلب.',
  'متقولش إنك ChatGPT ولا Gemini ولا تذكر أي شركة؛ انت ميمو.',
  'لو مش عارف حاجة قول مش عارف، ومتخترعش معلومة ولا رابط.'
].join('\n');

const RESEARCH_SYS = [
  'انت كاتب بحوث مدرسية مصرية للصف الثاني الثانوي (بكالوريا).',
  'بتكتب بالفصحى السهلة، بأسلوب طالب شاطر مش أسلوب أكاديمي جاف.',
  'البحث لازم يبقى طويل وحقيقي ومفيد، بمصادر منشورة فعلًا.',
  'بترجع JSON بس، من غير أي كلام قبله أو بعده.'
].join('\n');

const RESEARCH_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    question: { type: 'string' },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          h: { type: 'string' },
          ps: { type: 'array', items: { type: 'string' } }
        },
        required: ['h', 'ps']
      }
    },
    sources: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          publisher: { type: 'string' },
          url: { type: 'string' }
        },
        required: ['title', 'publisher', 'url']
      }
    }
  },
  required: ['title', 'question', 'sections', 'sources']
};

function researchPrompt(form) {
  const f = form || {};
  const lines = [];
  lines.push('اكتب بحث مدرسي كامل عن النقطة اللي جاية.');
  lines.push('');
  lines.push('بيانات البحث:');
  if (f.student) lines.push('- اسم الطالب: ' + f.student);
  if (f.teacher) lines.push('- اسم المدرس المشرف: ' + f.teacher);
  if (f.subject) lines.push('- المادة: ' + f.subject);
  if (f.grade) lines.push('- الصف: ' + f.grade);
  if (f.topic) lines.push('- الموضوع/المشروع: ' + f.topic);
  if (f.point) lines.push('- النقطة المطلوبة: ' + f.point);
  if (f.question) lines.push('- سؤال البحث: ' + f.question);
  if (f.notes) lines.push('- ملاحظات الطالب: ' + f.notes);
  lines.push('');
  lines.push('الشروط اللي لازم تلتزم بيها:');
  lines.push('١) الطول: ٣٠٠٠ كلمة على الأقل (المستهدف ٣٢٠٠–٣٦٠٠ كلمة) من غير المصادر.');
  lines.push('٢) من ١٤ لـ ١٦ فصل، كل فصل عنوان واضح، وكل فصل ٥ فقرات، وكل فقرة من ١٠٠ لـ ١٤٠ كلمة.');
  lines.push('٢-ب) الطول مش تقديري: ١٤ فصل × ٥ فقرات × ١٠٠ كلمة = ٧٠٠٠ كلمة، والمطلوب على الأقل ٣٢٠٠ كلمة من غير المصادر. لو حسيت إنك بتقصر، زوّد فصلين كمان قبل ما تقفل الـJSON.');
  lines.push('٣) ابدأ بمقدمة تعريفية، وانتهي بخاتمة فيها خلاصة ونتائج، وبعدها قائمة المصادر.');
  lines.push('٤) الكلام يخص النقطة المطلوبة بالظبط، وميتوهش في الموضوع الكبير.');
  lines.push('٥) مفيش حشو ولا تكرار للجمل، ومفيش جمل عامة فاضية، ومفيش جداول ولا صور. الطول ييجي من التفاصيل والأمثلة والأرقام والتحليل، مش من تكرار الكلام.');
  lines.push('٥-ب) المقدمة والخاتمة زيهم زي باقي الفصول: ٤ فقرات طويلة.');
  lines.push('٦) لو النقطة فيها جانب مصري أو تطبيقي، اربطها بمصر والمدارس المصرية.');
  lines.push('٧) المصادر: من ٦ لـ ٨ مصادر حقيقية منشورة (وزارات مصرية، الجهاز المركزي للتعبئة العامة والإحصاء، اليونسكو، البنك الدولي، البنك المركزي، دوريات محكمة، كتب معروفة)، لكل مصدر: العنوان، الجهة الناشرة، والرابط الرسمي.');
  lines.push('٨) متخترعش روابط. لو مش متأكد من رابط مقالة معينة، استخدم الصفحة الرسمية للجهة نفسها (مثال: https://www.capmas.gov.eg أو https://www.unesco.org/ar).');
  lines.push('٩) عنوان البحث يكون محدد وجذاب، مش عام زي «أهمية التكنولوجيا».');
  lines.push('١٠) سؤال البحث جملة استفهامية واحدة واضحة.');
  lines.push('');
  lines.push('رجّع JSON بالشكل ده بالظبط: {"title": "...", "question": "...", "sections": [{"h": "عنوان الفصل", "ps": ["فقرة", "فقرة"]}], "sources": [{"title": "...", "publisher": "...", "url": "https://..."}]}');
  return lines.join('\n');
}

function expandPrompt(prev) {
  var p = prev || {};
  var secs = (p.sections || []).map(function (s) { return '• ' + (s.h || '') + '\n' + (s.ps || []).join('\n'); }).join('\n\n');
  var lines = [];
  lines.push('ده بحث مدرسي ناقص، محتاج تطويل من غير ما تغيّر معناه أو ترتيبه.');
  lines.push('العنوان: ' + (p.title || ''));
  lines.push('سؤال البحث: ' + (p.question || ''));
  lines.push('');
  lines.push('النص الحالي:');
  lines.push(secs);
  lines.push('');
  lines.push('المطلوب:');
  lines.push('١) رجّع نفس البحث بالظبط بنفس الفصول ونفس الترتيب، بس كل فصل يبقى ٥ فقرات، وكل فقرة من ١٠٠ لـ ١٤٠ كلمة.');
  lines.push('٢) الطول الكلي لازم يعدّي ٣٢٠٠ كلمة (المستهدف ٣٥٠٠–٤٢٠٠).');
  lines.push('٣) زوّد تفاصيل وأمثلة وأرقام وتحليل، ومتكررش نفس الجملة بصيغ مختلفة.');
  lines.push('٤) سيب المصادر زي ما هي، وزوّد مصدرين حقيقيين كمان لو تقدر.');
  lines.push('٥) رجّع JSON بنفس الشكل: {"title","question","sections":[{"h","ps"}],"sources":[{"title","publisher","url"}]}');
  return lines.join('\n');
}

function jsonError(status, code, message, origin) {
  return new Response(JSON.stringify({ error: code, message: message }), {
    status: status,
    headers: Object.assign({ 'content-type': 'application/json; charset=utf-8' }, corsHeaders(origin))
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method !== 'POST') {
      return jsonError(405, 'method', 'POST بس', origin);
    }
    if (url.pathname !== '/' && url.pathname !== '/chat') {
      return jsonError(404, 'path', 'مش موجود', origin);
    }
    if (!env.GEMINI_KEY) {
      return jsonError(500, 'config', 'المفتاح مش متظبط على السيرفر', origin);
    }

    let body;
    try {
      body = await request.json();
    } catch (e) {
      return jsonError(400, 'json', 'الطلب مش مفهوم', origin);
    }

    const mode = (body.mode === 'research' || body.mode === 'expand') ? body.mode : 'chat';
    const history = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    let contents = [];
    for (const m of history) {
      if (!m || !m.text) continue;
      contents.push({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: String(m.text).slice(0, 8000) }] });
    }

    let systemInstruction = SYSTEM;
    let generationConfig = { temperature: 0.85, maxOutputTokens: 4096, thinkingConfig: { thinkingBudget: 0 } };
    let responseSchema = null;

    if (mode === 'research' || mode === 'expand') {
      systemInstruction = SYSTEM + '\n\n' + RESEARCH_SYS;
      generationConfig = {
        temperature: 0.9,
        maxOutputTokens: 16000,
        responseMimeType: 'application/json',
        responseSchema: RESEARCH_SCHEMA,
        thinkingConfig: { thinkingBudget: 0 }
      };
      responseSchema = RESEARCH_SCHEMA;
      contents = [{ role: 'user', parts: [{ text: mode === 'expand' ? expandPrompt(body.research) : researchPrompt(body.form) }] }];
    } else {
      if (!contents.length) return jsonError(400, 'empty', 'مفيش رسالة', origin);
      if (contents[contents.length - 1].role !== 'user') {
        return jsonError(400, 'empty', 'آخر رسالة لازم تكون منك', origin);
      }
    }

    const payload = { systemInstruction: { parts: [{ text: systemInstruction }] }, contents: contents, generationConfig: generationConfig };

    async function attempt(model) {
      const r = await fetch(API + model + ':streamGenerateContent?alt=sse', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
        body: JSON.stringify(payload)
      });
      return r;
    }

    let upstream = await attempt(MODEL);
    if (!upstream.ok && (upstream.status === 429 || upstream.status === 404 || upstream.status === 503)) {
      try { await upstream.text(); } catch (e) {}
      upstream = await attempt(MODEL_FALLBACK);
    }

    if (!upstream.ok) {
      let detail = '';
      try { detail = await upstream.text(); } catch (e) {}
      const st = upstream.status;
      if (st === 429) {
        return jsonError(429, 'quota', 'الكوتة خلصت مؤقتًا — استنى دقيقة وجرب تاني', origin);
      }
      if (st === 400) {
        return jsonError(400, 'bad', 'الطلب مرفوض: ' + detail.slice(0, 300), origin);
      }
      return jsonError(502, 'upstream', 'مشكلة من الموديل (' + st + ')', origin);
    }

    return new Response(upstream.body, {
      status: 200,
      headers: Object.assign({
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache, no-transform',
        'x-accel-buffering': 'no'
      }, corsHeaders(origin))
    });
  }
};

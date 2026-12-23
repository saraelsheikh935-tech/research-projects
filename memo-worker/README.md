# ميمو — السيرفر (Cloudflare Worker)

الملف `worker.js` هو اللي شغال على Cloudflare باسم `memo-api`، وعنوانه:

```
https://memo-api.saraelsheikh935.workers.dev/
```

- مفتاح Gemini متخزن كـ Secret اسمه `GEMINI_KEY` جوه الـWorker، وعمره ما بيوصل للمتصفح ولا للمستودع.
- الصفحة (`memo.js`) بتنادي الـWorker ده، والـWorker هو اللي بيكلم Gemini.
- الـWorker بيقبل الطلبات من الموقع بس (`https://saraelsheikh935-tech.github.io`).
- الموديل: `gemini-3.5-flash`، ولو الكوتة ضربت بيجرّب `gemini-3.5-flash-lite`.
- أوضاع الطلب: `chat` (كلام عادي)، `research` (بحث كامل JSON)، `expand` (تطويل بحث موجود لحد ٣٠٠٠+ كلمة).

## طريقة التحديث

```bash
curl -X PUT "https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/workers/scripts/memo-api" \
  -H "Authorization: Bearer <CLOUDFLARE_API_TOKEN>" \
  -F 'metadata={"main_module":"worker.js","compatibility_date":"2026-11-01"};type=application/json' \
  -F 'worker.js=@memo-worker/worker.js;type=application/javascript+module'
```

تغيير المفتاح:

```bash
curl -X PUT "https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/workers/scripts/memo-api/secrets" \
  -H "Authorization: Bearer <CLOUDFLARE_API_TOKEN>" -H 'content-type: application/json' \
  -d '{"name":"GEMINI_KEY","text":"<المفتاح الجديد>","type":"secret_text"}'
```

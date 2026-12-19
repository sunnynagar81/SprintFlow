Browser test for the main flow (signup → workspace → project → board → move tasks → reload).
Needs the API on :4000 and the frontend on :5173, plus Google Chrome at /usr/bin/google-chrome
(edit `executablePath` in main-flow.mjs for your OS).

    npm install playwright-core@1.49.0
    node tests/e2e/main-flow.mjs

Browser test for the main flow: signup, workspace, project, add tasks, move tasks (drag and drop), reload.
Needs the API on :4000 and the frontend on :5173, and Google Chrome.
Edit `executablePath` in main-flow.mjs if Chrome is installed somewhere else.

    npm install playwright-core@1.49.0
    node tests/e2e/main-flow.mjs

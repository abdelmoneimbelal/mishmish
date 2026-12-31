// Entry point. `node server.mjs` with PORT and DB_FILE in the environment.
import { createApp } from './http.mjs';

const port = Number(process.env.PORT || 8787);
const file = process.env.DB_FILE || 'auth.db';
const app = createApp({ file, dev: process.env.NODE_ENV !== 'production' });
app.server.listen(port, () => {
    console.log(`mishmish auth listening on :${port}`);
});

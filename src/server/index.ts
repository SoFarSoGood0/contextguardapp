import { createServer, getServerPort } from '@devvit/web/server';
import { getRequestListener } from '@hono/node-server';
import { Hono } from 'hono';
import { api } from './routes/api';
import { menu } from './routes/menu';
import { forms } from './routes/forms';
import { triggers } from './routes/triggers';

const app = new Hono();

app.route('/api', api);
app.route('/internal/menu', menu);
app.route('/internal/form', forms);
app.route('/internal/triggers', triggers);

const server = createServer(getRequestListener(app.fetch));
server.listen(getServerPort());

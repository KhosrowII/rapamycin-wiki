import { context, createServer, getServerPort, reddit } from '@devvit/web/server';
import { handleMenu } from './menu.mjs';

createServer(async (request, response) => {
  const { status, body } = await handleMenu(request.method, request.url, {
    subredditName: context.subredditName,
    submit: options => reddit.submitCustomPost(options)
  });
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}).listen(getServerPort());

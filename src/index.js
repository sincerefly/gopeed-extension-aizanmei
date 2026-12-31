import { resolve } from './lib/resolve.js';

gopeed.events.onResolve(async ctx => {
  try {
    ctx.res = await resolve(ctx.req.url, gopeed.settings, fetch, message => gopeed.logger?.warn(message));
  } catch (error) {
    throw new MessageError(error.message || '爱赞美解析失败');
  }
});

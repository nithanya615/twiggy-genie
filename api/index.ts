const appPromise = import('../apps/server/dist/app.js')
  .then(({ createApp }) => createApp());

export default async function handler(req, res) {
  const app = await appPromise;
  return app(req, res);
}

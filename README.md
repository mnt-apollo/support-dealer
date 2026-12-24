# support-dealer

Página do sistema Dealer, publicada pelo Worker `support-dealer` da Cloudflare a cada push no `main`
(Workers Builds, `npx wrangler deploy`).

- `wrangler.jsonc`: configuração. `name` = nome do Worker na Cloudflare.
- `cloud/worker.js`: confere o login da Cloudflare Access (`cloud/auth.js`) e, no Office (ligação `PORTAL`), se a pessoa
  tem o espaço `support`; depois entrega a pasta `web/`.
- `web/index.html`: a página. `web/shell.js`, `shell.css` e `dealer.css` são cópias idênticas das do Office
  (`phlapollo/office-dealers`, pasta `web/`): não editar aqui, copiar de lá quando mudarem.

Para aparecer na barra lateral, o Office precisa do espaço `support` em `PORTALS` e de uma entrada em `PORTAL_LINKS`
com o endereço deste Worker.

Para o login funcionar: criar no Cloudflare Zero Trust › Access um aplicativo para o endereço deste Worker e colar o
"Application Audience (AUD) tag" em `ACCESS_AUD` no `wrangler.jsonc`. Enquanto estiver vazio, a página não abre para ninguém.

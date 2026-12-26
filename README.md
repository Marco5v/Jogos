# Dupla Diária

Web app multiplayer de jogos rápidos para casais e amigos com sala sincronizada, presença de jogadores e Ranking Diário (`America/Fortaleza`).

## Desenvolvimento local

```bash
npm install
npm run dev
```

## Build de produção

```bash
npm run build
npm run lint
```

## Deploy na Vercel (via GitHub)

1. Sincronize ou envie este repositório para o GitHub.
2. Importe o repositório em [vercel.com/new](https://vercel.com/new).
3. Confira as configurações de build:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `./` (raiz do repositório, onde ficam `package.json`, `index.html` e `vercel.json`)
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. O arquivo `vercel.json` na raiz já redireciona rotas SPA para `/index.html`:
   ```json
   {
     "rewrites": [
       { "source": "/(.*)", "destination": "/index.html" }
     ]
   }
   ```

## Multiplayer entre dispositivos (opcional)

Sem variáveis de ambiente, o app funciona automaticamente em modo local via `BroadcastChannel` + `localStorage` (ideal para testar em várias abas do mesmo navegador ou com bots demo).

Para sincronizar salas entre celulares diferentes na Vercel, configure em **Settings > Environment Variables**:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

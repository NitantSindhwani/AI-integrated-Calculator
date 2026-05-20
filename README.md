# Aurora Calculator

A PC-first Electron calculator with local login, saved history, advanced controls, animated panels, and a local mock AI helper.

## Run

1. Install Node.js if `npm` is not available on your PATH.
2. Install dependencies:

```bash
npm install
```

3. Start the Electron app:

```bash
npm start
```

## Test

```bash
npm test
```

## Notes

- Accounts and calculation history are stored locally in browser `localStorage`.
- Passwords are salted and hashed before storage, but this is still a local demo auth system, not production identity security.
- The AI helper is local/mock behavior and does not call an external API.

# ChessFlash

Chess flashcards for studying openings, tactics and other positions. Each card shows a position, and you answer by playing the right move, or a whole sequence of moves, on the board.

It works without an account. A small server adds optional accounts.

## Getting started

You need [Node.js](https://nodejs.org/) 24 or newer.

```sh
git clone https://github.com/CharlesReid23/ChessFlash.git
cd ChessFlash
npm install
npm run dev
```

Then open the address it prints, usually <http://localhost:5173>. For accounts, also run `npm run server` in a second terminal. See [Accounts](#accounts).

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run server` | Start the server for accounts, for development |
| `npm run build` | Build the site for production into `dist/` |
| `npm start` | Run the server for production. It also serves the site from `dist/` |
| `npm test` | Test the server |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Check the code with Oxlint |

## Decks

The home page lists your decks. **Study** shows the cards that are due, **Practice** goes through every card without affecting when they are due, and the pencil shows all of them, where you can rename the deck and add, change or remove cards. Click a card's board there to practice it, and press **Deck** to go back. The links below every large board open its position on the Lichess or Chess.com analysis board. The trash can deletes the deck and its progress. To make a deck, type a name (spaces are fine) and press **Create**.

`test-deck` contains the built-in cards. These can't be changed in the app, but you can add your own cards to it.

## Studying

Play the move you think is right. If it is, a green ✓ appears on the square, the opponent replies and you carry on until the line is finished. If it isn't, a red ✗ appears, the piece goes back after a moment, the move is marked in red, and you can try again. Press **Hint** to circle the piece to move, or **Answer** to see the move.

To castle, move the king two squares, or drag it onto the rook. While the opponent is about to reply, you can already make your next move. It is played after the reply, or dropped if it isn't legal then.

Click a move in the list, use the buttons under it, or scroll over the board, to look back through the moves:

| Button | Action |
| --- | --- |
| ↺ | Reset the card |
| ‹ / › | Back / forward one move (scroll down / up) |
| » | Go to the latest move |
| ↑↓ | Flip the board (also when making a card) |

## Spaced repetition

ChessFlash decides when to show each card again with [FSRS](https://github.com/open-spaced-repetition/ts-fsrs), the algorithm Anki uses. Cards you find hard come back often, and cards you know well come back after weeks or months.

- Finishing a card without a mistake counts as Good. Any wrong move counts as Again, and the card comes back in the same session. Only your first try counts.
- Each deck adds up to 20 new cards a day. A new card is shown twice on the first day.
- A new day starts at 4 am.

Editing a card keeps its progress, and deleting it removes the progress. To change the settings, see `src/lib/schedule.js`.

## Making your own cards

1. Press **New card** or the **+** square on a deck's page, or **New** while studying it.
2. Set up the position. Paste a FEN or a PGN, or place the pieces by hand. With a PGN, use **‹ ›** to pick the move the card starts from. Without one, you can press **Set** next to **Last move** and move a piece back to where it came from. That move is then played when the card opens.
3. Add a prompt if you want one, then press **Next**.
4. Play the line on the board, alternating between your answers and the opponent's responses. The line has to end on one of your answers.
5. Press **Save**. If the deck already has a card with the same position and moves, you are asked first.

Your decks and progress are stored in your browser's local storage, so they stay on that browser and are lost if you clear its site data. To back up a deck or move it to another device, press the floppy disk next to it to save it with its progress as a file, and load that file with **Import**. An imported deck is always added as a new one. Use the pencil or the trash can below a card to change or remove it. Changing the position clears the recorded line.

## Accounts

Accounts are handled by [Better Auth](https://better-auth.com/), and kept in a SQLite database in `data/`. People can sign in with an email address and password, or with Lichess, Google, GitHub, Discord or Twitch. **Decks and progress are not saved to the account yet**, only in the browser.

For development, nothing has to be set up. Emails are printed in the server's terminal instead of sent.

For production, copy `.env.example` to `.env` and fill it in, then run `npm run build` and `npm start`. The server only accepts connections from the same computer, and expects Cloudflare Tunnel in front of it: limits on sign-in attempts use the address that Cloudflare passes on.

## Card format

The built-in cards are in [`src/data/sample-deck.json`](src/data/sample-deck.json):

```json
{
  "id": "0",
  "pgn": "1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Bc4 Bc5",
  "prompt": "Play the main line of the Scotch Gambit",
  "answer": ["c3", "e5", "Bb5", "cxd4"],
  "responses": ["Nf6", "d5", "Ne4"]
}
```

| Field | Description |
| --- | --- |
| `id` | A unique name for the card |
| `pgn` | Moves leading to the position. The card starts after the last one, and the earlier moves appear in the move list. |
| `fen` | The position, for cards without a game history. The move list has no move numbers. Ignored if there is a `pgn`. |
| `lastMove` | For `fen` cards: the squares of the move that led to the position, such as `["f8", "c5"]`. It is played when the card opens, like the last move of a `pgn`. Can be left out. |
| `prompt` | The text shown with the card |
| `answer` | The moves the user has to find, in order, in standard notation (SAN) |
| `responses` | The opponent's replies. The first is played after the first answer, and so on. A card ends on an answer, so there is one fewer than in `answer`, and a response after the last answer is ignored. Can be left out if there is only one answer. |

With neither `pgn` nor `fen`, the card starts from the normal starting position. The side to move is the side you play.

Cards with an invalid position or an illegal move are skipped, with a message in the browser console.

## Project structure

```
src/
  App.jsx              Keeps the decks, and switches between the pages
  pages/
    Home.jsx           The list of decks
    Deck.jsx           The cards in a deck
    Account.jsx        Signing in, and the settings of an account
    Done.jsx           Shown when no more cards are due
  components/
    AnalysisLinks.jsx  The links below every large board
    ConfirmDialog.jsx  Asks before deleting something
    IconButton.jsx     A button with a picture instead of a word
    TopBar.jsx         The bar at the top of every page
    Flashcard.jsx      Studying a card
    CreateCard.jsx     Making or editing a card
    Board.jsx          A board that only allows legal moves
    BoardEditor.jsx    A board where pieces can be placed freely
    MoveList.jsx       The list of moves
  lib/
    analysis.js        Links to the Lichess and Chess.com analysis boards
    account.js         Talks to the server about accounts
    card.js            Turns a card into a position and a line of moves
    position.js        Reads, checks and edits FEN and PGN positions
    deckFile.js        Saves a deck to a file, and reads it back
    route.js           Gives each page its own address
    schedule.js        Decides which cards are due, with FSRS
    storage.js         Saves the user's decks and progress in the browser
    useWheelStep.js    Steps through moves with the scroll wheel
  data/
    sample-deck.json   The built-in cards in test-deck
server/
  index.js             Starts the server
  app.js               The addresses it answers, and security headers
  auth.js              Accounts and sign-in services
  config.js            Reads the settings from .env
  database.js          Opens the database
  email.js             Sends emails
```

## Built with

- [React](https://react.dev/) and [Vite](https://vite.dev/)
- [chessground](https://github.com/lichess-org/chessground), the Lichess board
- [chess.js](https://github.com/jhlywa/chess.js) for the rules of chess
- [Better Auth](https://github.com/better-auth/better-auth), [Hono](https://github.com/honojs/hono) and [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) for the server
- [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) for the spaced repetition

## License

[GPL-3.0](LICENSE)

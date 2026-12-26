# ChessFlash

Chess flashcards for studying openings, tactics and other positions. Each card shows a position, and you answer by playing the right move, or a whole sequence of moves, on the board.

ChessFlash runs entirely in the browser. There is no account or server.

## Getting started

You need [Node.js](https://nodejs.org/) 20.19+ or 22.12+.

```sh
git clone https://github.com/CharlesReid23/ChessFlash.git
cd ChessFlash
npm install
npm run dev
```

Then open the address it prints, usually <http://localhost:5173>.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Check the code with Oxlint |

## Studying

Play the move you think is right. If it is, the opponent replies and you carry on until the line is finished. If it isn't, the piece goes back, the move is marked in red, and you can try again or press **Answer** to see the move.

Use the buttons under the move list, or scroll over the board, to look back through the moves:

| Button | Action |
| --- | --- |
| ↺ | Reset the card |
| ‹ / › | Back / forward one move (scroll down / up) |
| » | Go to the latest move |

## Making your own cards

1. Press **New**.
2. Set up the position. Paste a FEN or a PGN, or place the pieces by hand. With a PGN, use **‹ ›** to pick the move the card starts from.
3. Add a prompt if you want one, then press **Next**.
4. Play the line on the board, alternating between your answers and the opponent's responses.
5. Press **Save**.

Your cards are stored in your browser's local storage, so they stay on that browser and are lost if you clear its site data. A saved card can be deleted but not edited.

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
| `responses` | The opponent's replies. The first is played after the first answer, and so on. Can be left out. |

With neither `pgn` nor `fen`, the card starts from the normal starting position. The side to move is the side you play.

Cards with an invalid position or an illegal move are skipped, with a message in the browser console.

## Project structure

```
src/
  App.jsx              Picks the current card, and switches between studying and creating
  components/
    Flashcard.jsx      Studying a card
    CreateCard.jsx     Making a card
    Board.jsx          A board that only allows legal moves
    BoardEditor.jsx    A board where pieces can be placed freely
    MoveList.jsx       The list of moves
  lib/
    card.js            Turns a card into a position and a line of moves
    position.js        Reads, checks and edits FEN and PGN positions
    storage.js         Saves the user's cards in the browser
    useWheelStep.js    Steps through moves with the scroll wheel
  data/
    sample-deck.json   The built-in cards
```

## Built with

- [React](https://react.dev/) and [Vite](https://vite.dev/)
- [chessground](https://github.com/lichess-org/chessground), the Lichess board
- [chess.js](https://github.com/jhlywa/chess.js) for the rules of chess

## License

[GPL-3.0](LICENSE)

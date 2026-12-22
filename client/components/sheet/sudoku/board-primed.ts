// resolves once the board has laid out so the splash can lift over a drawn grid
let markPrimed: () => void = () => {};
export const boardPrimed = new Promise<void>(resolve => {
  markPrimed = resolve;
});

export function markBoardPrimed() {
  markPrimed();
}

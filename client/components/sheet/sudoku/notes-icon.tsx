import Svg, { G, Line, Path } from 'react-native-svg';

// a crayon with a slash cut through it while notes are off
export function NotesIcon({
  background,
  color,
  off,
  size,
}: {
  background: string;
  color: string;
  off: boolean;
  size: number;
}) {
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      <G rotation={45} origin="12, 12">
        <Path d="M8.4 6.4a3.6 3.6 0 0 1 7.2 0V13H8.4z" fill={color} />
        <Path d="M8.4 14.6h7.2l-3 5.6a0.7 0.7 0 0 1-1.2 0z" fill={color} />
      </G>
      {off ? (
        <>
          {/* a band in the button colour cuts the crayon either side of the slash */}
          <Line stroke={background} strokeLinecap="round" strokeWidth={4.4} x1={4.6} x2={19.4} y1={4.6} y2={19.4} />
          <Line stroke={color} strokeLinecap="round" strokeWidth={1.9} x1={4.6} x2={19.4} y1={4.6} y2={19.4} />
        </>
      ) : null}
    </Svg>
  );
}

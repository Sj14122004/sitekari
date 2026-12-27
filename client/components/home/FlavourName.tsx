/** "Peanut Cocoa" on two lines, one word each. */
export function FlavourName({ name }: { name: string }) {
  const [first, second] = name.split(" ");
  return second ? <>{first}<br />{second}</> : first;
}

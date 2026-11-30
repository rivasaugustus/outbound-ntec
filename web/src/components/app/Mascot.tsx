import Image from "next/image";

/** NTec pixel mascot from the prototype. `face` = head only (square). */
export function Mascot({ size = 84, face = false }: { size?: number; face?: boolean }) {
  return face ? (
    <Image src="/assets/mascote-rosto.png" alt="" width={size} height={size} className="px-art" />
  ) : (
    <Image src="/assets/mascote.png" alt="" width={size} height={Math.round((size * 1024) / 960)} className="px-art" />
  );
}

export interface ShibaMascotProps {
  className?: string;
  alt?: string;
}

/**
 * IronFlow 柴犬健身吉祥物 Logo / AI 教練頭像。
 */
export function ShibaMascot({
  className = 'w-8 h-8 rounded-lg',
  alt = 'IronFlow 柴犬 AI 教練',
}: ShibaMascotProps) {
  return (
    <img
      src="/shiba-logo.png"
      alt={alt}
      className={`object-cover select-none shrink-0 ${className}`}
      draggable={false}
    />
  );
}

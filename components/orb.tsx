// Знак помощника: светящееся ядро и три орбиты, которые медленно вращаются. Образ «собираю ответ из глав».
// Чистый CSS (классы .orb в app/globals.css), цвета из токенов. При reduced motion стоит неподвижно.
export function Orb({ size = 40, dense = false }: { size?: number; dense?: boolean }) {
  return (
    <span className={`orb${dense ? " orb--dense" : ""}`} style={{ width: size, height: size }} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

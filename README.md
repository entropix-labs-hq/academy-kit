# Academy Kit

Учебный портал для клиентов вашего продукта: видео с главами, короткие памятки, AI-помощник, который отвечает со ссылкой на нужную минуту ролика, тесты и сертификаты с проверкой по QR. Шаблон, который Claude Code разворачивает под вашу компанию за один разговор.

*English below.*

## Быстрый старт с Claude Code

Откройте [Claude Code](https://claude.com/claude-code) в пустой папке и вставьте:

```text
Разверни для меня учебный портал по шаблону https://github.com/entropix-labs-hq/academy-kit.
Склонируй репозиторий, прочитай SETUP.md и веди меня по шагам: сначала задай вопросы
о моей компании, продукте и курсе, потом настрой бренд, курс, базу, помощника и выкладку.
Ключи я буду вставлять сам, в чат их не присылаю.
```

Claude задаст вопросы о компании и курсе, перенесёт ваши материалы в нужный формат, настроит цвета и логотип, подключит Supabase, Claude API и почту, проверит всё локально и выложит на ваш домен. Подробный порядок в [SETUP.md](SETUP.md): по нему можно пройти и руками.

## Что внутри

- **Вход только по приглашению.** Команда академии заводит компанию и приглашает её администратора, администратор приглашает сотрудников. Открытой регистрации нет. При первом входе по ссылке портал просит задать пароль.
- **Первый вход.** Человек отмечает свои роли (одну или несколько) и цель на день, проходит короткий тур. Портал собирает ему курс: модуль 1 и главы его направлений.
- **Главная.** Следующий шаг с места остановки, цель дня, серия дней, уровень и опыт, модули, бейджи, состояние сертификата.
- **Модуль = одно видео с главами.** Главы на шкале и списком, памятка текущей главы, текст ролика. Глава засчитывается, когда просмотрено 80% её времени. Видео на YouTube «по ссылке» или файлом.
- **AI-помощник на Claude API.** Панель на любой странице. Отвечает только по материалам академии, ссылки ведут на главу и минуту видео. База знаний кэшируется, каждый вопрос записывается с токенами и стоимостью, на человека действует дневной лимит.
- **Тесты.** Проверяет сервер; при ошибках портал показывает главы, которые стоит пересмотреть.
- **Сертификаты в PDF.** Имя, дата, номер, подпись, QR-код. Страница `/verify/<номер>` проверяет подлинность без входа.
- **Опыт, уровни, бейджи, серия дней.** Лёгкая геймификация без соревнования.
- **Администратор компании** видит прогресс своих сотрудников и приглашает новых. Компании изолированы друг от друга на уровне базы.
- **Партнёрский блок (по желанию).** Закрытый модуль для отмеченных компаний, свой тест и сертификат, формы «Сообщить об ошибке» и «Предложить доработку».
- Светлая и тёмная тема, телефон и компьютер.

## Что вы меняете под себя

| Файл | Что |
|---|---|
| `academy.config.ts` | название, компания, подпись в сертификате, имя помощника, часовой пояс, уровни |
| `content/course.md` | курс: модули, главы, текст роликов, памятки ([формат](content/README.md)) |
| `content/tracks.ts` | направления по ролям |
| `content/quiz.ts` | вопросы тестов |
| `app/globals.css` | цвета (токены в начале файла) |
| `components/logo.tsx`, `components/mark.ts`, `app/icon.svg` | логотип |

В шаблоне демо-курс про вымышленный сервис «Пример»: его заменяют своим.

## Стек

Next.js 16 (App Router, TypeScript) · Supabase (Postgres, Auth, RLS) · Claude API (`@anthropic-ai/sdk`) · Resend · pdf-lib · Vercel. Тесты: Vitest, права проверяются на встроенном Postgres (PGlite).

```bash
npm install
npm run dev            # http://localhost:3000, нужен .env.local (см. .env.example)
npm test               # права (RLS), логика курса, PDF сертификата
npm run lint
npm run typecheck
npm run content        # собрать курс из content/course.md
npm run db:migrate     # применить миграции (нужна SUPABASE_DB_URL)
npm run admin:create -- you@company.com "Имя"   # первый вход в пустую академию
npm run seed           # тестовые компании и учётки .test; seed:clean убирает
npm run video -- m1 https://youtu.be/… ./папка   # привязать видео модуля
```

## Права и безопасность

- Права проверяет база: политики RLS и триггеры в `supabase/migrations`, тесты в `tests/rls.test.ts`.
- Прогресс, опыт, попытки тестов и сертификаты пишет только сервер после своих проверок: ученик не может «накрутить» их запросом к API.
- Секреты только в переменных окружения. В логи не пишутся почта и тексты вопросов.

---

## English

**Academy Kit** is a customer-education portal template: chaptered videos with short memos, an AI assistant (Claude API) that answers from your course and links to the exact minute of a video, quizzes, PDF certificates with QR verification, light gamification, invite-only access with company isolation enforced by Postgres RLS.

**Quick start:** open Claude Code in an empty folder and paste:

```text
Set up a training portal for me from the template https://github.com/entropix-labs-hq/academy-kit.
Clone it, read SETUP.md and guide me step by step: first ask about my company, product and course,
then configure branding, content, database, assistant and deployment. I will paste keys myself.
```

The UI and docs are in Russian; Claude will translate the interface if you ask (see SETUP.md, step 2).

## Лицензия

[MIT](LICENSE). Сделано в Entropix Labs.

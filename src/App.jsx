import { useEffect, useMemo, useState } from 'react';
import { searchBooks } from './lib/bookSearchApi';

const STORAGE_KEY = 'reading-community-books-v1';

function createSampleBooks() {
  return [
    { id: crypto.randomUUID(), title: '달과 6펜스', author: '서머싯 몸', status: 'reading', progress: 35, source: 'local' },
    { id: crypto.randomUUID(), title: '미움받을 용기', author: '기시미 이치로', status: 'reading', progress: 62, source: 'local' },
    { id: crypto.randomUUID(), title: '위대한 개츠비', author: 'F. 스콧 피츠제럴드', status: 'done', progress: 100, source: 'local' },
    { id: crypto.randomUUID(), title: '데미안', author: '헤르만 헤세', status: 'done', progress: 100, source: 'local' },
    { id: crypto.randomUUID(), title: '어린 왕자', author: '앙투안 드 생텍쥐페리', status: 'reading', progress: 78, source: 'local' },
  ];
}

const emptyForm = { title: '', author: '', progress: 0, status: 'reading' };

function loadBooks() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return createSampleBooks();
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed) || parsed.length === 0) return createSampleBooks();
    return parsed.map((book) => ({
      source: 'local',
      status: 'reading',
      progress: 0,
      ...book,
    }));
  } catch {
    return createSampleBooks();
  }
}

function clampProgress(value) {
  const next = Number(value);
  if (Number.isNaN(next)) return 0;
  return Math.min(100, Math.max(0, next));
}

function buildCoverUrl(coverId) {
  return `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`;
}

function makeBookIdFromSearch(book) {
  return `openlibrary:${book.id}`;
}

export default function App() {
  const [books, setBooks] = useState(loadBooks);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchState, setSearchState] = useState('idle');
  const [searchMessage, setSearchMessage] = useState('');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
  }, [books]);

  const filteredBooks = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return books;
    return books.filter((book) => [book.title, book.author].some((field) => field.toLowerCase().includes(normalized)));
  }, [books, query]);

  const readingBooks = filteredBooks.filter((book) => book.status === 'reading');
  const completedBooks = filteredBooks.filter((book) => book.status === 'done');

  const stats = useMemo(() => {
    const total = books.length;
    const reading = books.filter((book) => book.status === 'reading').length;
    const completed = books.filter((book) => book.status === 'done').length;
    return { total, reading, completed };
  }, [books]);

  function updateBook(id, updates) {
    setBooks((current) =>
      current.map((book) =>
        book.id === id
          ? {
              ...book,
              ...updates,
              progress:
                updates.progress === undefined
                  ? book.progress
                  : clampProgress(updates.progress),
            }
          : book
      )
    );
  }

  function addBook(event) {
    event.preventDefault();
    const title = form.title.trim();
    const author = form.author.trim();

    if (!title || !author) return;

    setBooks((current) => [
      {
        id: crypto.randomUUID(),
        title,
        author,
        status: form.status,
        progress: form.status === 'done' ? 100 : clampProgress(form.progress),
        source: 'local',
      },
      ...current,
    ]);
    setForm(emptyForm);
  }

  function removeBook(id) {
    setBooks((current) => current.filter((book) => book.id !== id));
  }

  async function handleSearch(event) {
    event.preventDefault();
    const trimmed = searchQuery.trim();

    if (!trimmed) {
      setSearchResults([]);
      setSearchState('idle');
      setSearchMessage('검색어를 입력해 주세요.');
      return;
    }

    setSearchState('loading');
    setSearchMessage('');

    try {
      const results = await searchBooks(trimmed);
      setSearchResults(results);
      setSearchState(results.length > 0 ? 'success' : 'empty');
    } catch {
      setSearchResults([]);
      setSearchState('error');
      setSearchMessage('도서 검색 중 오류가 발생했습니다.');
    }
  }

  function addSearchResultToLibrary(result) {
    setBooks((current) => {
      const alreadyExists = current.some((book) => {
        if (book.source !== 'openlibrary') return false;
        return book.title === result.title && book.author === result.author;
      });

      if (alreadyExists) return current;

      return [
        {
          id: makeBookIdFromSearch(result),
          title: result.title,
          author: result.author,
          status: 'reading',
          progress: 0,
          source: 'openlibrary',
          year: result.year,
          isbns: result.isbns,
          coverId: result.coverId,
        },
        ...current,
      ];
    });
  }

  function BookCard({ book }) {
    const isDone = book.status === 'done';

    return (
      <article className="book-card">
        <div className="book-card__top">
          <div>
            <p className="book-card__label">{isDone ? '완독' : '읽는 중'}</p>
            <h3>{book.title}</h3>
            <p className="book-card__author">{book.author}</p>
          </div>
          <button className="ghost-button" type="button" onClick={() => removeBook(book.id)}>
            삭제
          </button>
        </div>

        <div className="progress-block">
          <div className="progress-track" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${clampProgress(book.progress)}%` }} />
          </div>
          <div className="progress-meta">
            <span>진행률</span>
            <strong>{clampProgress(book.progress)}%</strong>
          </div>
        </div>

        <label className="slider-label">
          <span>직접 조정</span>
          <input
            type="range"
            min="0"
            max="100"
            value={clampProgress(book.progress)}
            onChange={(event) =>
              updateBook(book.id, {
                progress: event.target.value,
                status: Number(event.target.value) >= 100 ? 'done' : 'reading',
              })
            }
          />
        </label>

        <div className="status-row">
          <button
            type="button"
            className={book.status === 'reading' ? 'chip chip--active' : 'chip'}
            onClick={() =>
              updateBook(book.id, {
                status: 'reading',
                progress: Math.min(clampProgress(book.progress), 99),
              })
            }
          >
            읽는 중
          </button>
          <button
            type="button"
            className={book.status === 'done' ? 'chip chip--active' : 'chip'}
            onClick={() => updateBook(book.id, { status: 'done', progress: 100 })}
          >
            완독
          </button>
        </div>
      </article>
    );
  }

  function SearchResultCard({ result }) {
    return (
      <article className="search-card">
        <div className="search-card__media">
          {result.coverId ? (
            <img src={buildCoverUrl(result.coverId)} alt={`${result.title} 표지`} />
          ) : (
            <div className="search-card__placeholder">표지 없음</div>
          )}
        </div>

        <div className="search-card__body">
          <p className="book-card__label">Open Library</p>
          <h3>{result.title}</h3>
          <p className="book-card__author">{result.author}</p>

          <dl className="search-meta">
            <div>
              <dt>첫 출간</dt>
              <dd>{result.year}</dd>
            </div>
            <div>
              <dt>ISBN</dt>
              <dd>{result.isbns.length > 0 ? result.isbns.join(', ') : '정보 없음'}</dd>
            </div>
          </dl>

          <button type="button" className="primary-button primary-button--small" onClick={() => addSearchResultToLibrary(result)}>
            내 서재에 추가
          </button>
        </div>
      </article>
    );
  }

  return (
    <main className="app-shell">
      <section className="hero">
        <p className="eyebrow">독서 커뮤니티 MVP</p>
        <h1>독서 커뮤니티</h1>
        <p className="hero-copy">
          읽는 중인 책과 완독한 책을 한 화면에서 관리하고, 책 제목과 저자를 빠르게 검색할 수 있습니다.
        </p>

        <div className="stats-grid">
          <div className="stat-card">
            <strong>{stats.total}</strong>
            <span>전체</span>
          </div>
          <div className="stat-card">
            <strong>{stats.reading}</strong>
            <span>읽는 중</span>
          </div>
          <div className="stat-card">
            <strong>{stats.completed}</strong>
            <span>완독</span>
          </div>
        </div>
      </section>

      <section className="panel">
        <label className="search-box">
          <span>책 제목 / 저자 검색</span>
          <input
            type="search"
            placeholder="예: 어린 왕자, 헤세"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </section>

      <section className="panel">
        <h2>책 추가</h2>
        <form className="book-form" onSubmit={addBook}>
          <label>
            <span>책 제목</span>
            <input
              type="text"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              placeholder="책 제목"
            />
          </label>
          <label>
            <span>저자</span>
            <input
              type="text"
              value={form.author}
              onChange={(event) => setForm((current) => ({ ...current, author: event.target.value }))}
              placeholder="저자"
            />
          </label>
          <label>
            <span>진행률</span>
            <input
              type="number"
              min="0"
              max="100"
              value={form.progress}
              onChange={(event) => setForm((current) => ({ ...current, progress: event.target.value }))}
            />
          </label>
          <label>
            <span>상태</span>
            <select
              value={form.status}
              onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
            >
              <option value="reading">읽는 중</option>
              <option value="done">완독</option>
            </select>
          </label>
          <button className="primary-button" type="submit">
            책 추가
          </button>
        </form>
      </section>

      <section className="panel">
        <h2>도서 검색</h2>
        <form className="book-form book-form--search" onSubmit={handleSearch}>
          <label className="book-form__full">
            <span>검색어</span>
            <input
              type="search"
              placeholder="예: Harry Potter, 추리 소설"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>
          <button className="primary-button" type="submit">
            검색
          </button>
        </form>

        {searchState === 'idle' ? (
          <p className="empty-state">검색어를 입력하고 검색 버튼을 눌러 Open Library 도서를 찾아보세요.</p>
        ) : null}
        {searchState === 'loading' ? <p className="empty-state">검색 중...</p> : null}
        {searchState === 'error' ? <p className="empty-state">{searchMessage}</p> : null}
        {searchState === 'empty' ? <p className="empty-state">검색 결과가 없습니다.</p> : null}

        {searchState === 'success' ? (
          <div className="search-results">
            {searchResults.map((result) => (
              <SearchResultCard key={result.id} result={result} />
            ))}
          </div>
        ) : null}
      </section>

      <section className="lists-grid">
        <div className="panel">
          <h2>읽는 중</h2>
          <div className="book-list">
            {readingBooks.length > 0 ? (
              readingBooks.map((book) => <BookCard key={book.id} book={book} />)
            ) : (
              <p className="empty-state">조건에 맞는 읽는 중 책이 없습니다.</p>
            )}
          </div>
        </div>

        <div className="panel">
          <h2>완독</h2>
          <div className="book-list">
            {completedBooks.length > 0 ? (
              completedBooks.map((book) => <BookCard key={book.id} book={book} />)
            ) : (
              <p className="empty-state">조건에 맞는 완독 책이 없습니다.</p>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

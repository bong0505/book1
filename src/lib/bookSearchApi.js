const SEARCH_URL = 'https://openlibrary.org/search.json';

function normalizeBook(result) {
  const title = result.title?.trim() || '제목 없음';
  const authors = Array.isArray(result.author_name) ? result.author_name.filter(Boolean) : [];
  const coverId = typeof result.cover_i === 'number' ? result.cover_i : null;
  const year =
    typeof result.first_publish_year === 'number' ? String(result.first_publish_year) : '정보 없음';
  const isbns = Array.isArray(result.isbn) ? result.isbn.filter(Boolean).slice(0, 3) : [];

  return {
    id: result.key || `${title}-${authors.join('-')}`,
    title,
    author: authors.length > 0 ? authors.join(', ') : '저자 정보 없음',
    year,
    isbns,
    coverId,
  };
}

export async function searchBooks(query) {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = new URL(SEARCH_URL);
  url.searchParams.set('q', trimmed);
  url.searchParams.set('limit', '10');

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('도서 검색 요청에 실패했습니다.');
  }

  const data = await response.json();
  const docs = Array.isArray(data.docs) ? data.docs : [];
  return docs.map(normalizeBook);
}

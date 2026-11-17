import { describe, expect, it } from 'vitest';
import { sanitizeSearch } from '../src/igdb/client.js';
import { toGameDto, unixToDate } from '../src/igdb/mapper.js';

describe('toGameDto', () => {
  it('convierte un juego completo de IGDB a nuestro formato', () => {
    const dto = toGameDto({
      id: 1942,
      name: 'The Witcher 3: Wild Hunt',
      summary: 'RPG de mundo abierto',
      first_release_date: 1431993600, // 19-05-2015
      cover: { id: 1, image_id: 'co1wyy' },
      genres: [{ id: 12, name: 'Role-playing (RPG)' }],
      platforms: [{ id: 6, name: 'PC (Microsoft Windows)' }],
      total_rating: 92.64,
      total_rating_count: 1500,
    });

    expect(dto).toEqual({
      igdb_id: 1942,
      title: 'The Witcher 3: Wild Hunt',
      description: 'RPG de mundo abierto',
      release_date: '2015-05-19',
      cover_url: 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1wyy.jpg',
      genres: [{ igdb_id: 12, name: 'Role-playing (RPG)' }],
      platforms: [{ igdb_id: 6, name: 'PC (Microsoft Windows)' }],
      rating: 93,
      rating_count: 1500,
    });
  });

  it('rellena con null o [] los campos que IGDB no envía', () => {
    const dto = toGameDto({ id: 1, name: 'Juego sin datos' });
    expect(dto.description).toBeNull();
    expect(dto.release_date).toBeNull();
    expect(dto.cover_url).toBeNull();
    expect(dto.rating).toBeNull();
    expect(dto.rating_count).toBeNull();
    expect(dto.genres).toEqual([]);
  });
});

describe('utilidades', () => {
  it('unixToDate convierte segundos Unix a YYYY-MM-DD', () => {
    expect(unixToDate(0)).toBe('1970-01-01');
    expect(unixToDate(undefined)).toBeNull();
  });

  it('sanitizeSearch quita comillas y barras que romperían la consulta', () => {
    expect(sanitizeSearch('  the "witcher" \\ 3 ')).toBe('the witcher  3');
  });
});

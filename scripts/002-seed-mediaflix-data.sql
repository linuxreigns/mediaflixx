-- Seed data for MediaFlix
-- Sample movies and TV shows with realistic data

-- Insert categories
INSERT INTO categories (name, slug, description, display_order) VALUES
  ('Trending Now', 'trending', 'Popular content right now', 1),
  ('New Releases', 'new-releases', 'Recently added content', 2),
  ('Top Rated', 'top-rated', 'Highest rated content', 3),
  ('Action & Adventure', 'action-adventure', 'Action packed movies and shows', 4),
  ('Comedy', 'comedy', 'Laugh out loud entertainment', 5),
  ('Drama', 'drama', 'Emotional and compelling stories', 6),
  ('Sci-Fi & Fantasy', 'sci-fi-fantasy', 'Science fiction and fantasy worlds', 7),
  ('Horror', 'horror', 'Scary and thrilling content', 8),
  ('Documentaries', 'documentaries', 'Real stories and events', 9),
  ('Anime', 'anime', 'Japanese animation', 10),
  ('Family', 'family', 'Family-friendly content', 11),
  ('Thriller', 'thriller', 'Edge of your seat suspense', 12)
ON CONFLICT (slug) DO NOTHING;

-- Insert sample media
INSERT INTO media (title, description, tagline, media_type, release_year, runtime_minutes, poster_url, backdrop_url, rating, vote_count, maturity_rating, genres, cast_members, directors, is_featured) VALUES
  ('Cosmic Odyssey', 'A team of astronauts embarks on humanity''s most ambitious space mission to find a new home among the stars.', 'The journey to save humanity begins', 'movie', 2025, 148, 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1920&h=1080&fit=crop', 8.7, 15420, 'PG-13', ARRAY['Sci-Fi', 'Adventure', 'Drama'], ARRAY['Emma Stone', 'Ryan Gosling', 'Idris Elba'], ARRAY['Christopher Nolan'], true),
  
  ('The Last Kingdom: Rebirth', 'In a world where magic has returned, a reluctant hero must unite the fractured kingdoms against an ancient evil.', 'Magic returns. Kingdoms fall. Heroes rise.', 'series', 2024, 55, 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=1920&h=1080&fit=crop', 9.1, 28340, 'TV-MA', ARRAY['Fantasy', 'Drama', 'Action'], ARRAY['Henry Cavill', 'Ana de Armas', 'Oscar Isaac'], ARRAY['Denis Villeneuve'], true),
  
  ('Neon Streets', 'A cyberpunk thriller following a hacker who uncovers a conspiracy that threatens to destroy the digital world.', 'In the future, trust no one', 'movie', 2025, 132, 'https://images.unsplash.com/photo-1493711662062-fa541f7f3d24?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1515630278258-407f66498911?w=1920&h=1080&fit=crop', 8.4, 12890, 'R', ARRAY['Sci-Fi', 'Thriller', 'Action'], ARRAY['Keanu Reeves', 'Zendaya', 'Dev Patel'], ARRAY['Lana Wachowski'], true),
  
  ('Whispers in the Dark', 'A family moves into an old Victorian mansion, only to discover they are not alone.', 'Some doors should never be opened', 'movie', 2024, 118, 'https://images.unsplash.com/photo-1509248961895-b4f8b1e52c4c?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1520034475321-cbe63696469a?w=1920&h=1080&fit=crop', 7.8, 8920, 'R', ARRAY['Horror', 'Thriller'], ARRAY['Florence Pugh', 'Ethan Hawke'], ARRAY['Ari Aster'], false),
  
  ('The Grand Heist', 'An elite team of thieves plans the most ambitious heist in history: stealing from three casinos simultaneously.', 'One night. Three casinos. Zero margin for error.', 'movie', 2025, 142, 'https://images.unsplash.com/photo-1596838132731-3301c3fd4317?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1511882150382-421056c89033?w=1920&h=1080&fit=crop', 8.2, 19450, 'PG-13', ARRAY['Action', 'Thriller', 'Comedy'], ARRAY['George Clooney', 'Brad Pitt', 'Margot Robbie'], ARRAY['Steven Soderbergh'], true),
  
  ('Love in Paris', 'Two strangers meet by chance in Paris and spend an unforgettable week exploring the city of love.', 'Sometimes fate finds you', 'movie', 2024, 108, 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=1920&h=1080&fit=crop', 7.9, 14320, 'PG-13', ARRAY['Romance', 'Drama', 'Comedy'], ARRAY['Timothée Chalamet', 'Lily Collins'], ARRAY['Richard Linklater'], false),
  
  ('Eternal Warriors', 'An ancient order of immortal warriors must protect humanity from a threat that could end all existence.', 'Immortality is a curse. And a weapon.', 'series', 2025, 50, 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop', 8.9, 22150, 'TV-MA', ARRAY['Fantasy', 'Action', 'Drama'], ARRAY['Jason Momoa', 'Charlize Theron', 'Chiwetel Ejiofor'], ARRAY['Chad Stahelski'], true),
  
  ('Ocean''s Secrets', 'A marine biologist discovers an underwater civilization that could change everything we know about life on Earth.', 'The greatest discovery lies beneath', 'documentary', 2024, 95, 'https://images.unsplash.com/photo-1682687220742-aba13b6e50ba?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=1920&h=1080&fit=crop', 9.0, 8760, 'PG', ARRAY['Documentary', 'Nature'], ARRAY['David Attenborough'], ARRAY['James Cameron'], false),
  
  ('Shadows of Tokyo', 'A detective in near-future Tokyo investigates a series of murders that lead to a shocking conspiracy.', 'In the neon glow, darkness hides', 'anime', 2025, 24, 'https://images.unsplash.com/photo-1480796927426-f609979314bd?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=1920&h=1080&fit=crop', 9.2, 31200, 'TV-MA', ARRAY['Anime', 'Thriller', 'Sci-Fi'], ARRAY['Japanese Voice Cast'], ARRAY['Shinichiro Watanabe'], true),
  
  ('Family Adventures', 'A magical compass leads a family on an incredible journey through enchanted lands.', 'Adventure awaits around every corner', 'movie', 2024, 98, 'https://images.unsplash.com/photo-1682687220208-22d7a2543e88?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1920&h=1080&fit=crop', 7.5, 11230, 'PG', ARRAY['Family', 'Adventure', 'Fantasy'], ARRAY['Dwayne Johnson', 'Emily Blunt'], ARRAY['Jon Favreau'], false),
  
  ('Mind Games', 'A psychological thriller where nothing is as it seems and trust becomes the ultimate weapon.', 'Question everything. Trust no one.', 'movie', 2025, 128, 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1478760329108-5c3ed9d495a0?w=1920&h=1080&fit=crop', 8.6, 16780, 'R', ARRAY['Thriller', 'Mystery', 'Drama'], ARRAY['Jake Gyllenhaal', 'Rosamund Pike'], ARRAY['David Fincher'], true),
  
  ('The Comedy Club', 'Follow the lives and laughs of comedians trying to make it big in New York City.', 'Making people laugh is serious business', 'series', 2024, 30, 'https://images.unsplash.com/photo-1527224538127-2104bb71c51b?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1496024840928-4c417adf211d?w=1920&h=1080&fit=crop', 8.1, 9870, 'TV-14', ARRAY['Comedy', 'Drama'], ARRAY['Pete Davidson', 'Awkwafina', 'Kumail Nanjiani'], ARRAY['Judd Apatow'], false),
  
  ('Battle Royale: Origins', 'The untold story of how the world''s most dangerous competition came to be.', 'Before the games, there was war', 'movie', 2025, 156, 'https://images.unsplash.com/photo-1485846234645-a62644f84728?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1920&h=1080&fit=crop', 8.3, 21340, 'R', ARRAY['Action', 'Sci-Fi', 'Thriller'], ARRAY['Tom Holland', 'Florence Pugh', 'John Boyega'], ARRAY['Russo Brothers'], true),
  
  ('Planet Earth: The New Age', 'Witness the extraordinary changes happening to our planet and the creatures adapting to survive.', 'Our planet. Our future.', 'documentary', 2025, 50, 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?w=1920&h=1080&fit=crop', 9.4, 18920, 'PG', ARRAY['Documentary', 'Nature'], ARRAY['David Attenborough'], ARRAY['Alastair Fothergill'], false),
  
  ('Midnight Express', 'A high-speed train journey becomes a fight for survival when mysterious passengers reveal deadly intentions.', 'Next stop: nowhere', 'movie', 2024, 112, 'https://images.unsplash.com/photo-1474487548417-781cb71495f3?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1515165076942-46a021b95d90?w=1920&h=1080&fit=crop', 7.7, 10560, 'R', ARRAY['Thriller', 'Action'], ARRAY['Chris Hemsworth', 'Tilda Swinton'], ARRAY['Bong Joon-ho'], false)
ON CONFLICT DO NOTHING;

-- Link media to categories
INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'Cosmic Odyssey' AND c.slug IN ('trending', 'sci-fi-fantasy', 'top-rated')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'The Last Kingdom: Rebirth' AND c.slug IN ('trending', 'sci-fi-fantasy', 'top-rated', 'drama')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'Neon Streets' AND c.slug IN ('trending', 'sci-fi-fantasy', 'action-adventure', 'thriller')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'Whispers in the Dark' AND c.slug IN ('horror', 'thriller', 'new-releases')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'The Grand Heist' AND c.slug IN ('trending', 'action-adventure', 'comedy', 'thriller')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'Love in Paris' AND c.slug IN ('drama', 'comedy', 'new-releases')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'Eternal Warriors' AND c.slug IN ('trending', 'sci-fi-fantasy', 'action-adventure', 'top-rated')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'Ocean''s Secrets' AND c.slug IN ('documentaries', 'top-rated')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'Shadows of Tokyo' AND c.slug IN ('trending', 'anime', 'thriller', 'top-rated')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'Family Adventures' AND c.slug IN ('family', 'sci-fi-fantasy', 'new-releases')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'Mind Games' AND c.slug IN ('trending', 'thriller', 'drama', 'top-rated')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'The Comedy Club' AND c.slug IN ('comedy', 'drama', 'new-releases')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'Battle Royale: Origins' AND c.slug IN ('trending', 'action-adventure', 'sci-fi-fantasy', 'thriller')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'Planet Earth: The New Age' AND c.slug IN ('documentaries', 'top-rated', 'family')
ON CONFLICT DO NOTHING;

INSERT INTO media_categories (media_id, category_id)
SELECT m.id, c.id FROM media m, categories c 
WHERE m.title = 'Midnight Express' AND c.slug IN ('thriller', 'action-adventure', 'new-releases')
ON CONFLICT DO NOTHING;

-- Insert sample episodes for series
INSERT INTO episodes (media_id, season_number, episode_number, title, description, runtime_minutes, air_date)
SELECT m.id, 1, 1, 'The Awakening', 'Magic returns to the world after a thousand years of silence.', 58, '2024-01-15'
FROM media m WHERE m.title = 'The Last Kingdom: Rebirth'
ON CONFLICT DO NOTHING;

INSERT INTO episodes (media_id, season_number, episode_number, title, description, runtime_minutes, air_date)
SELECT m.id, 1, 2, 'The Gathering Storm', 'The hero learns of the ancient prophecy that binds their fate.', 54, '2024-01-22'
FROM media m WHERE m.title = 'The Last Kingdom: Rebirth'
ON CONFLICT DO NOTHING;

INSERT INTO episodes (media_id, season_number, episode_number, title, description, runtime_minutes, air_date)
SELECT m.id, 1, 3, 'Blood and Magic', 'An epic battle reveals the true cost of wielding power.', 62, '2024-01-29'
FROM media m WHERE m.title = 'The Last Kingdom: Rebirth'
ON CONFLICT DO NOTHING;

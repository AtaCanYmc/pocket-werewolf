-- A role without a side. The database deals it and keeps it alive or not; whether a
-- living Survivor shares the win is worked out from the finished game.
INSERT INTO private.roles (id, team, name) VALUES
    ('Survivor', 'neutral', 'Hayatta Kalan')
ON CONFLICT (id) DO UPDATE SET team = EXCLUDED.team, name = EXCLUDED.name;

-- =====================================================================
-- diggin 초기 DB 구조 (PostgreSQL 16)
-- 넷플릭스 콘텐츠 메타데이터(data/titles.json)와 가상 유저 평가 데이터를 저장한다.
-- id 가 넷플릭스에서 온 테이블(titles, genres, tags, people)은 넷플릭스 원본 id 를 PK 로 그대로 쓴다.
-- =====================================================================

BEGIN;

-- 작품 임베딩 저장용 벡터 타입(pgvector). pgvector 가 포함된 이미지(pgvector/pgvector:pg16)가 필요하다.
CREATE EXTENSION IF NOT EXISTS vector;

-- 수정 시 updated_at 을 현재 시각으로 갱신하는 트리거 함수. 테이블별 트리거는 파일 끝에서 건다.
CREATE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- 작품
-- ---------------------------------------------------------------------
CREATE TABLE titles (
    id              BIGINT       PRIMARY KEY,
    type            VARCHAR(10)  NOT NULL CHECK (type IN ('SHOW', 'MOVIE')),
    title_en        TEXT         NOT NULL,
    title_ko        TEXT,
    synopsis_en     TEXT,
    synopsis_ko     TEXT,
    latest_year     SMALLINT,
    release_date    DATE,
    runtime_sec     INTEGER      CHECK (runtime_sec >= 0),
    season_count    SMALLINT     CHECK (season_count >= 0),
    maturity_level  SMALLINT,
    certification   VARCHAR(10),
    boxart_url      TEXT,
    story_art_url   TEXT,
    collected_at    TIMESTAMPTZ  NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

COMMENT ON TABLE  titles                IS '넷플릭스 작품(시리즈, 영화)';
COMMENT ON COLUMN titles.id             IS '넷플릭스 작품 ID';
COMMENT ON COLUMN titles.type           IS '작품 유형';
COMMENT ON COLUMN titles.title_en       IS '영어 제목';
COMMENT ON COLUMN titles.title_ko       IS '한국어 제목';
COMMENT ON COLUMN titles.synopsis_en    IS '영어 줄거리';
COMMENT ON COLUMN titles.synopsis_ko    IS '한국어 줄거리';
COMMENT ON COLUMN titles.latest_year    IS '대표 연도';
COMMENT ON COLUMN titles.release_date   IS '최초 공개일';
COMMENT ON COLUMN titles.runtime_sec    IS '상영 시간(초)';
COMMENT ON COLUMN titles.season_count   IS '시즌 개수';
COMMENT ON COLUMN titles.maturity_level IS '넷플릭스 내부 관람 등급';
COMMENT ON COLUMN titles.certification  IS '국내 관람 등급 표기';
COMMENT ON COLUMN titles.boxart_url     IS '포스터(박스아트) 이미지 URL';
COMMENT ON COLUMN titles.story_art_url  IS '가로형 대표 이미지 URL';
COMMENT ON COLUMN titles.collected_at   IS '넷플릭스에서 수집한 시각';
COMMENT ON COLUMN titles.created_at     IS '행 생성 시각';
COMMENT ON COLUMN titles.updated_at     IS '행 마지막 수정 시각';

-- ---------------------------------------------------------------------
-- 장르, 태그, 인물 (마스터)
-- ---------------------------------------------------------------------
CREATE TABLE genres (
    id          BIGINT      PRIMARY KEY,
    name_en     TEXT        NOT NULL,
    name_ko     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE  genres            IS '넷플릭스 장르';
COMMENT ON COLUMN genres.id         IS '넷플릭스 장르 ID';
COMMENT ON COLUMN genres.name_en    IS '영어 장르명';
COMMENT ON COLUMN genres.name_ko    IS '한국어 장르명';
COMMENT ON COLUMN genres.created_at IS '행 생성 시각';
COMMENT ON COLUMN genres.updated_at IS '행 마지막 수정 시각';

CREATE TABLE tags (
    id          BIGINT      PRIMARY KEY,
    name_en     TEXT        NOT NULL,
    name_ko     TEXT,
    is_mood     BOOLEAN     NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE  tags            IS '넷플릭스 작품 태그';
COMMENT ON COLUMN tags.id         IS '넷플릭스 태그 ID';
COMMENT ON COLUMN tags.name_en    IS '영어 태그명';
COMMENT ON COLUMN tags.name_ko    IS '한국어 태그명';
COMMENT ON COLUMN tags.is_mood    IS '분위기 태그 여부';
COMMENT ON COLUMN tags.created_at IS '행 생성 시각';
COMMENT ON COLUMN tags.updated_at IS '행 마지막 수정 시각';

CREATE TABLE people (
    id          BIGINT      PRIMARY KEY,
    name_en     TEXT        NOT NULL,
    name_ko     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE  people            IS '작품에 참여한 인물';
COMMENT ON COLUMN people.id         IS '넷플릭스 인물 ID';
COMMENT ON COLUMN people.name_en    IS '영어 이름';
COMMENT ON COLUMN people.name_ko    IS '한국어 이름';
COMMENT ON COLUMN people.created_at IS '행 생성 시각';
COMMENT ON COLUMN people.updated_at IS '행 마지막 수정 시각';

-- ---------------------------------------------------------------------
-- 작품 연결 테이블
-- ---------------------------------------------------------------------
CREATE TABLE title_genres (
    title_id    BIGINT      NOT NULL REFERENCES titles (id) ON DELETE CASCADE,
    genre_id    BIGINT      NOT NULL REFERENCES genres (id),
    sort_order  SMALLINT    NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (title_id, genre_id)
);
CREATE INDEX idx_title_genres_genre_id ON title_genres (genre_id);

COMMENT ON TABLE  title_genres            IS '작품-장르 연결';
COMMENT ON COLUMN title_genres.title_id   IS '작품 ID';
COMMENT ON COLUMN title_genres.genre_id   IS '장르 ID';
COMMENT ON COLUMN title_genres.sort_order IS '넷플릭스가 내려준 장르 순서';
COMMENT ON COLUMN title_genres.created_at IS '행 생성 시각';
COMMENT ON COLUMN title_genres.updated_at IS '행 마지막 수정 시각';

CREATE TABLE title_tags (
    title_id    BIGINT      NOT NULL REFERENCES titles (id) ON DELETE CASCADE,
    tag_id      BIGINT      NOT NULL REFERENCES tags (id),
    sort_order  SMALLINT    NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (title_id, tag_id)
);
CREATE INDEX idx_title_tags_tag_id ON title_tags (tag_id);

COMMENT ON TABLE  title_tags            IS '작품-태그 연결';
COMMENT ON COLUMN title_tags.title_id   IS '작품 ID';
COMMENT ON COLUMN title_tags.tag_id     IS '태그 ID';
COMMENT ON COLUMN title_tags.sort_order IS '넷플릭스가 내려준 태그 순서';
COMMENT ON COLUMN title_tags.created_at IS '행 생성 시각';
COMMENT ON COLUMN title_tags.updated_at IS '행 마지막 수정 시각';

CREATE TABLE title_people (
    title_id    BIGINT      NOT NULL REFERENCES titles (id) ON DELETE CASCADE,
    person_id   BIGINT      NOT NULL REFERENCES people (id),
    role        VARCHAR(10) NOT NULL CHECK (role IN ('CAST', 'CREATOR', 'DIRECTOR', 'WRITER')),
    sort_order  SMALLINT    NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (title_id, person_id, role)
);
CREATE INDEX idx_title_people_person_id ON title_people (person_id);

COMMENT ON TABLE  title_people            IS '작품-인물 연결';
COMMENT ON COLUMN title_people.title_id   IS '작품 ID';
COMMENT ON COLUMN title_people.person_id  IS '인물 ID';
COMMENT ON COLUMN title_people.role       IS '역할';
COMMENT ON COLUMN title_people.sort_order IS '역할 안에서의 표기 순서';
COMMENT ON COLUMN title_people.created_at IS '행 생성 시각';
COMMENT ON COLUMN title_people.updated_at IS '행 마지막 수정 시각';

CREATE TABLE title_similars (
    title_id          BIGINT      NOT NULL REFERENCES titles (id) ON DELETE CASCADE,
    similar_title_id  BIGINT      NOT NULL,
    sort_order        SMALLINT    NOT NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (title_id, similar_title_id)
);

COMMENT ON TABLE  title_similars                  IS '넷플릭스가 제시한 비슷한 작품 목록';
COMMENT ON COLUMN title_similars.title_id         IS '기준 작품 ID';
COMMENT ON COLUMN title_similars.similar_title_id IS '비슷한 작품 ID';
COMMENT ON COLUMN title_similars.sort_order       IS '넷플릭스가 내려준 순서';
COMMENT ON COLUMN title_similars.created_at       IS '행 생성 시각';
COMMENT ON COLUMN title_similars.updated_at       IS '행 마지막 수정 시각';

CREATE TABLE title_embeddings (
    title_id     BIGINT       NOT NULL REFERENCES titles (id) ON DELETE CASCADE,
    model        VARCHAR(100) NOT NULL,
    source_text  TEXT         NOT NULL,
    embedding    vector       NOT NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    PRIMARY KEY (title_id, model)
);

COMMENT ON TABLE  title_embeddings             IS '작품 임베딩(모델별)';
COMMENT ON COLUMN title_embeddings.title_id    IS '작품 ID';
COMMENT ON COLUMN title_embeddings.model       IS '임베딩 모델명';
COMMENT ON COLUMN title_embeddings.source_text IS '임베딩에 넣은 원문(제목, 줄거리, 장르, 태그, 출연진)';
COMMENT ON COLUMN title_embeddings.embedding   IS '임베딩 벡터';
COMMENT ON COLUMN title_embeddings.created_at  IS '행 생성 시각';
COMMENT ON COLUMN title_embeddings.updated_at  IS '행 마지막 수정 시각';

-- ---------------------------------------------------------------------
-- 유저
-- ---------------------------------------------------------------------
CREATE TABLE users (
    id                 BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name               TEXT        NOT NULL,
    persona            TEXT,
    role               VARCHAR(10) NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
    kakao_id           BIGINT      UNIQUE,
    profile_image_url  TEXT,
    login_id           VARCHAR(50) UNIQUE,
    password_hash      TEXT,
    onboarded_at       TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE  users                   IS '서비스 유저(카카오 로그인 유저, 관리자, 추천 테스트용 가상 유저)';
COMMENT ON COLUMN users.id           IS '유저 ID';
COMMENT ON COLUMN users.name         IS '유저 이름';
COMMENT ON COLUMN users.persona      IS '가상 유저의 취향 설명';
COMMENT ON COLUMN users.role              IS '권한(USER: 일반, ADMIN: 관리자)';
COMMENT ON COLUMN users.kakao_id          IS '카카오 회원번호(카카오 로그인 유저만)';
COMMENT ON COLUMN users.profile_image_url IS '카카오 프로필 사진 URL';
COMMENT ON COLUMN users.login_id          IS '아이디 로그인용 ID(관리자 계정만 사용)';
COMMENT ON COLUMN users.password_hash     IS '비밀번호 해시(scrypt$솔트$해시, 관리자 계정만 사용)';
COMMENT ON COLUMN users.onboarded_at IS '취향 시작하기 완료 시각(NULL 이면 미완료)';
COMMENT ON COLUMN users.created_at   IS '행 생성 시각';
COMMENT ON COLUMN users.updated_at IS '행 마지막 수정 시각';

CREATE TABLE user_ratings (
    user_id     BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title_id    BIGINT      NOT NULL REFERENCES titles (id) ON DELETE CASCADE,
    rating      SMALLINT    NOT NULL CHECK (rating IN (-1, 1, 2)),
    rated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, title_id)
);
CREATE INDEX idx_user_ratings_title_id ON user_ratings (title_id);

COMMENT ON TABLE  user_ratings          IS '유저의 작품 평가';
COMMENT ON COLUMN user_ratings.user_id  IS '유저 ID';
COMMENT ON COLUMN user_ratings.title_id IS '작품 ID';
COMMENT ON COLUMN user_ratings.rating   IS '평가(-1: 별로예요, 1: 좋아요, 2: 최고예요)';
COMMENT ON COLUMN user_ratings.rated_at   IS '평가 시각';
COMMENT ON COLUMN user_ratings.created_at IS '행 생성 시각';
COMMENT ON COLUMN user_ratings.updated_at IS '행 마지막 수정 시각';

CREATE TABLE user_watches (
    user_id          BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title_id         BIGINT      NOT NULL REFERENCES titles (id) ON DELETE CASCADE,
    watch_count      INTEGER     NOT NULL DEFAULT 1 CHECK (watch_count >= 1),
    last_watched_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, title_id)
);
CREATE INDEX idx_user_watches_title_id ON user_watches (title_id);

COMMENT ON TABLE  user_watches                 IS '유저의 시청 기록';
COMMENT ON COLUMN user_watches.user_id         IS '유저 ID';
COMMENT ON COLUMN user_watches.title_id        IS '작품 ID';
COMMENT ON COLUMN user_watches.watch_count     IS '시청 횟수(다시 본 횟수 포함)';
COMMENT ON COLUMN user_watches.last_watched_at IS '마지막 시청 시각';
COMMENT ON COLUMN user_watches.created_at      IS '행 생성 시각';
COMMENT ON COLUMN user_watches.updated_at      IS '행 마지막 수정 시각';

CREATE TABLE user_watchlist (
    user_id     BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title_id    BIGINT      NOT NULL REFERENCES titles (id) ON DELETE CASCADE,
    added_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, title_id)
);
CREATE INDEX idx_user_watchlist_title_id ON user_watchlist (title_id);

COMMENT ON TABLE  user_watchlist            IS '유저의 나중에 볼 작품(찜)';
COMMENT ON COLUMN user_watchlist.user_id    IS '유저 ID';
COMMENT ON COLUMN user_watchlist.title_id   IS '작품 ID';
COMMENT ON COLUMN user_watchlist.added_at   IS '찜한 시각';
COMMENT ON COLUMN user_watchlist.created_at IS '행 생성 시각';
COMMENT ON COLUMN user_watchlist.updated_at IS '행 마지막 수정 시각';

CREATE TABLE user_preferred_tags (
    user_id     BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    tag_id      BIGINT      NOT NULL REFERENCES tags (id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, tag_id)
);

COMMENT ON TABLE  user_preferred_tags            IS '취향 시작하기에서 고른 분위기 태그';
COMMENT ON COLUMN user_preferred_tags.user_id    IS '유저 ID';
COMMENT ON COLUMN user_preferred_tags.tag_id     IS '태그 ID';
COMMENT ON COLUMN user_preferred_tags.created_at IS '행 생성 시각';
COMMENT ON COLUMN user_preferred_tags.updated_at IS '행 마지막 수정 시각';

CREATE TABLE user_preferred_genres (
    user_id     BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    genre_id    BIGINT      NOT NULL REFERENCES genres (id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, genre_id)
);

COMMENT ON TABLE  user_preferred_genres            IS '취향 시작하기에서 고른 장르';
COMMENT ON COLUMN user_preferred_genres.user_id    IS '유저 ID';
COMMENT ON COLUMN user_preferred_genres.genre_id   IS '장르 ID';
COMMENT ON COLUMN user_preferred_genres.created_at IS '행 생성 시각';
COMMENT ON COLUMN user_preferred_genres.updated_at IS '행 마지막 수정 시각';

-- ---------------------------------------------------------------------
-- 추천 검증 (가중치 조합별 추천 결과 스냅샷)
-- ---------------------------------------------------------------------
CREATE TABLE recommendation_runs (
    id                BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name              TEXT         NOT NULL,
    weight_embedding  NUMERIC(4,3) NOT NULL DEFAULT 0 CHECK (weight_embedding BETWEEN 0 AND 1),
    weight_tag        NUMERIC(4,3) NOT NULL DEFAULT 0 CHECK (weight_tag BETWEEN 0 AND 1),
    weight_similar    NUMERIC(4,3) NOT NULL DEFAULT 0 CHECK (weight_similar BETWEEN 0 AND 1),
    embedding_model   VARCHAR(100),
    hit_rate_20       REAL,
    hit_rate_100      REAL,
    evaluated_users   INTEGER      NOT NULL DEFAULT 0,
    holdouts          INTEGER      NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);

COMMENT ON TABLE  recommendation_runs                  IS '추천 실행(가중치 조합) 기록';
COMMENT ON COLUMN recommendation_runs.id               IS '실행 ID';
COMMENT ON COLUMN recommendation_runs.name             IS '실행 이름(예: 비슷한 작품만, 1차 중간검증)';
COMMENT ON COLUMN recommendation_runs.weight_embedding IS '임베딩 유사도 가중치(a)';
COMMENT ON COLUMN recommendation_runs.weight_tag       IS '태그 취향 점수 가중치(b)';
COMMENT ON COLUMN recommendation_runs.weight_similar   IS '넷플릭스 비슷한 작품 점수 가중치(c)';
COMMENT ON COLUMN recommendation_runs.embedding_model  IS '사용한 임베딩 모델명(임베딩 미사용이면 NULL)';
COMMENT ON COLUMN recommendation_runs.hit_rate_20      IS '좋아한 작품을 하나씩 숨겼을 때 추천 상위 20편 안에서 다시 찾은 비율(0~1)';
COMMENT ON COLUMN recommendation_runs.hit_rate_100     IS '같은 방식으로 상위 100편 안에서 다시 찾은 비율(0~1)';
COMMENT ON COLUMN recommendation_runs.evaluated_users  IS '검증에 쓴 유저 수';
COMMENT ON COLUMN recommendation_runs.holdouts         IS '숨겨 본 작품 수(검증 횟수)';
COMMENT ON COLUMN recommendation_runs.created_at       IS '행 생성 시각';
COMMENT ON COLUMN recommendation_runs.updated_at       IS '행 마지막 수정 시각';

CREATE TABLE recommendation_results (
    run_id           BIGINT      NOT NULL REFERENCES recommendation_runs (id) ON DELETE CASCADE,
    user_id          BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title_id         BIGINT      NOT NULL REFERENCES titles (id) ON DELETE CASCADE,
    rank             SMALLINT    NOT NULL CHECK (rank >= 1),
    score            REAL        NOT NULL,
    score_embedding  REAL,
    score_tag        REAL,
    score_similar    REAL,
    reason           TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (run_id, user_id, title_id),
    UNIQUE (run_id, user_id, rank)
);

COMMENT ON TABLE  recommendation_results                 IS '실행별 유저 추천 결과';
COMMENT ON COLUMN recommendation_results.run_id          IS '실행 ID';
COMMENT ON COLUMN recommendation_results.user_id         IS '유저 ID';
COMMENT ON COLUMN recommendation_results.title_id        IS '추천 작품 ID';
COMMENT ON COLUMN recommendation_results.rank            IS '추천 순위(1부터)';
COMMENT ON COLUMN recommendation_results.score           IS '최종 점수(0~1)';
COMMENT ON COLUMN recommendation_results.score_embedding IS '임베딩 유사도 점수(0~1)';
COMMENT ON COLUMN recommendation_results.score_tag       IS '태그 취향 점수(0~1)';
COMMENT ON COLUMN recommendation_results.score_similar   IS '넷플릭스 비슷한 작품 점수(0~1)';
COMMENT ON COLUMN recommendation_results.reason          IS '화면에 보여줄 추천 이유';
COMMENT ON COLUMN recommendation_results.created_at      IS '행 생성 시각';
COMMENT ON COLUMN recommendation_results.updated_at      IS '행 마지막 수정 시각';

-- ---------------------------------------------------------------------
-- updated_at 자동 갱신 트리거
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_titles_updated_at         BEFORE UPDATE ON titles         FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_genres_updated_at         BEFORE UPDATE ON genres         FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_tags_updated_at           BEFORE UPDATE ON tags           FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_people_updated_at         BEFORE UPDATE ON people         FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_title_genres_updated_at   BEFORE UPDATE ON title_genres   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_title_tags_updated_at     BEFORE UPDATE ON title_tags     FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_title_people_updated_at   BEFORE UPDATE ON title_people   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_title_similars_updated_at BEFORE UPDATE ON title_similars FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_title_embeddings_updated_at BEFORE UPDATE ON title_embeddings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_users_updated_at          BEFORE UPDATE ON users          FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_ratings_updated_at   BEFORE UPDATE ON user_ratings   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_watches_updated_at   BEFORE UPDATE ON user_watches   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_watchlist_updated_at BEFORE UPDATE ON user_watchlist FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_preferred_tags_updated_at   BEFORE UPDATE ON user_preferred_tags   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_user_preferred_genres_updated_at BEFORE UPDATE ON user_preferred_genres FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_recommendation_runs_updated_at    BEFORE UPDATE ON recommendation_runs    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_recommendation_results_updated_at BEFORE UPDATE ON recommendation_results FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;

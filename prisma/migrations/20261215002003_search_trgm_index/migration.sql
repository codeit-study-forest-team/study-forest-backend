-- 홈 검색(contains + insensitive = ILIKE '%검색어%')이 전체 스캔하지 않도록 trigram 인덱스 추가
-- 더미 10만 건 측정: 검색 1회 약 1,033ms -> 25ms ('React'), 1,274ms -> 4.4ms ('도토리42')
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateIndex
CREATE INDEX "studies_name_trgm_idx" ON "studies" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "studies_description_trgm_idx" ON "studies" USING GIN ("description" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "studies_nickname_trgm_idx" ON "studies" USING GIN ("nickname" gin_trgm_ops);

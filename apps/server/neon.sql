-- Apply once as owner. Create the restricted thulla_server read-only role for this schema before the final grant.
CREATE SCHEMA thulla;

CREATE TABLE thulla.head (singleton boolean PRIMARY KEY CHECK(singleton), revision bigint NOT NULL, request_id uuid, saved_at timestamptz NOT NULL DEFAULT now());

INSERT INTO thulla.head(singleton,revision) VALUES(true,0);

CREATE TABLE thulla.records (kind text NOT NULL, pos bigint NOT NULL, body jsonb NOT NULL, PRIMARY KEY(kind,pos));

CREATE TABLE thulla.daily_undo (slot smallint NOT NULL, day date NOT NULL, kind text NOT NULL, pos bigint NOT NULL, prior jsonb, PRIMARY KEY(slot,kind,pos));

CREATE FUNCTION thulla.commit_batch(expected bigint, token uuid, changes jsonb) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,thulla AS $$
DECLARE
  h thulla.head%ROWTYPE;
  today date := (now() AT TIME ZONE 'UTC')::date;
  bucket smallint := (today - date '2020-01-01') % 7;
BEGIN
  SELECT * INTO STRICT h FROM thulla.head WHERE singleton FOR UPDATE;
  IF h.request_id=token THEN RETURN h.revision; END IF;
  IF h.revision<>expected THEN RAISE EXCEPTION 'Concurrent game writer' USING ERRCODE='40001'; END IF;
  IF changes IS NULL OR jsonb_typeof(changes)<>'array' OR token IS NULL OR expected IS NULL THEN RAISE EXCEPTION 'Invalid batch'; END IF;
  -- Keep the first pre-change image for each UTC day. Only rotate old recovery history.
  IF (h.saved_at AT TIME ZONE 'UTC')::date < today THEN
    DELETE FROM thulla.daily_undo WHERE day < today - 6;
  END IF;
  INSERT INTO thulla.daily_undo(slot,day,kind,pos,prior)
    SELECT bucket,today,c.kind,c.pos,r.body
    FROM jsonb_to_recordset(changes) AS c(kind text,pos bigint,body jsonb)
    LEFT JOIN thulla.records r USING(kind,pos)
    ON CONFLICT(slot,kind,pos) DO NOTHING;
  DELETE FROM thulla.records r USING jsonb_to_recordset(changes) AS c(kind text,pos bigint,body jsonb)
    WHERE c.body IS NULL AND r.kind=c.kind AND r.pos=c.pos;
  INSERT INTO thulla.records(kind,pos,body)
    SELECT kind,pos,body FROM jsonb_to_recordset(changes) AS c(kind text,pos bigint,body jsonb)
    WHERE body IS NOT NULL ON CONFLICT(kind,pos) DO UPDATE SET body=excluded.body;
  UPDATE thulla.head SET revision=h.revision+1,request_id=token,saved_at=clock_timestamp() WHERE singleton;
  RETURN h.revision+1;
END $$;

REVOKE ALL ON FUNCTION thulla.commit_batch(bigint,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION thulla.commit_batch(bigint,uuid,jsonb) TO thulla_server;

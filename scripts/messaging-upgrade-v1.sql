-- Messaging upgrade v1
-- Adds multi-attachment support and delete-for-me / delete-for-everyone controls

ALTER TABLE direct_messages
  ALTER COLUMN content DROP NOT NULL;

ALTER TABLE direct_messages
  DROP CONSTRAINT IF EXISTS direct_messages_content_check;

ALTER TABLE direct_messages
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS video_thumbnail_url TEXT,
  ADD COLUMN IF NOT EXISTS attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS deleted_for_sender BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_for_receiver BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_for_everyone BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

UPDATE direct_messages
SET attachments = CASE
  WHEN jsonb_typeof(attachments) = 'array' AND jsonb_array_length(attachments) > 0 THEN attachments
  ELSE
    COALESCE(
      CASE
        WHEN image_url IS NOT NULL THEN jsonb_build_array(jsonb_build_object('type', 'image', 'url', image_url))
        ELSE '[]'::jsonb
      END,
      '[]'::jsonb
    ) ||
    COALESCE(
      CASE
        WHEN video_url IS NOT NULL THEN jsonb_build_array(
          jsonb_build_object('type', 'video', 'url', video_url, 'thumbnail_url', video_thumbnail_url)
        )
        ELSE '[]'::jsonb
      END,
      '[]'::jsonb
    )
END
WHERE attachments IS NULL
   OR jsonb_typeof(attachments) <> 'array'
   OR jsonb_array_length(attachments) = 0;

ALTER TABLE direct_messages
  DROP CONSTRAINT IF EXISTS direct_messages_content_or_media_check;

ALTER TABLE direct_messages
  ADD CONSTRAINT direct_messages_content_or_media_check
  CHECK (
    NULLIF(trim(COALESCE(content, '')), '') IS NOT NULL
    OR image_url IS NOT NULL
    OR video_url IS NOT NULL
    OR jsonb_array_length(COALESCE(attachments, '[]'::jsonb)) > 0
  ) NOT VALID;

CREATE INDEX IF NOT EXISTS idx_dm_sender_visible
  ON direct_messages(sender_id, deleted_for_sender, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_dm_receiver_visible
  ON direct_messages(receiver_id, deleted_for_receiver, created_at DESC);

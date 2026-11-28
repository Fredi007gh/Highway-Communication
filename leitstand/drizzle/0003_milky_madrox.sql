CREATE TABLE `ceo_task_handoffs` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text NOT NULL,
	`record_id` text NOT NULL,
	`draft_revision` integer NOT NULL,
	`approved_payload` text NOT NULL,
	`state` text NOT NULL,
	`task_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `handoff_actor_record` ON `ceo_task_handoffs` (`actor_id`,`record_id`);
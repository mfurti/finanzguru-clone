CREATE TABLE `contract` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`counterparty` text NOT NULL,
	`area` text NOT NULL,
	`category_id` text,
	`amount_cents` integer NOT NULL,
	`direction` text DEFAULT 'out' NOT NULL,
	`interval` text NOT NULL,
	`account_id` text,
	`start_date` text NOT NULL,
	`minimum_term_months` integer,
	`notice_months` integer DEFAULT 0 NOT NULL,
	`renewal` text DEFAULT 'monthly' NOT NULL,
	`renewal_months` integer,
	`contract_number` text,
	`note` text,
	`reminder_days` integer DEFAULT 14 NOT NULL,
	`reminder_dismissed_for` text,
	`cancelled_at` text,
	`end_date` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `category`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "contract_name_len" CHECK(length("contract"."name") BETWEEN 1 AND 80),
	CONSTRAINT "contract_counterparty_len" CHECK(length("contract"."counterparty") BETWEEN 1 AND 200),
	CONSTRAINT "contract_area" CHECK(area IN ('housing', 'telecom', 'streaming', 'leisure', 'education', 'mobility', 'energy', 'loans', 'other')),
	CONSTRAINT "contract_direction" CHECK(direction IN ('out', 'in')),
	CONSTRAINT "contract_interval" CHECK(interval IN ('monthly', 'quarterly', 'semiannual', 'annual')),
	CONSTRAINT "contract_renewal" CHECK(renewal IN ('monthly', 'extend')),
	CONSTRAINT "contract_amount_positive" CHECK("contract"."amount_cents" > 0),
	CONSTRAINT "contract_minimum_term" CHECK("contract"."minimum_term_months" IS NULL OR "contract"."minimum_term_months" BETWEEN 1 AND 120),
	CONSTRAINT "contract_notice" CHECK("contract"."notice_months" BETWEEN 0 AND 24),
	CONSTRAINT "contract_renewal_months" CHECK(("contract"."renewal" = 'extend' AND "contract"."renewal_months" IS NOT NULL AND "contract"."renewal_months" BETWEEN 1 AND 60) OR ("contract"."renewal" = 'monthly' AND "contract"."renewal_months" IS NULL)),
	CONSTRAINT "contract_number_len" CHECK("contract"."contract_number" IS NULL OR length("contract"."contract_number") <= 60),
	CONSTRAINT "contract_note_len" CHECK("contract"."note" IS NULL OR length("contract"."note") <= 2000),
	CONSTRAINT "contract_reminder_days" CHECK("contract"."reminder_days" BETWEEN 0 AND 90),
	CONSTRAINT "contract_cancel_end" CHECK("contract"."cancelled_at" IS NULL OR "contract"."end_date" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE `contract_payment_link` (
	`contract_id` text NOT NULL,
	`transaction_id` text NOT NULL,
	`mode` text NOT NULL,
	PRIMARY KEY(`contract_id`, `transaction_id`),
	FOREIGN KEY (`contract_id`) REFERENCES `contract`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "contract_link_mode" CHECK(mode IN ('linked', 'unlinked'))
);
--> statement-breakpoint
CREATE TABLE `contract_suggestion_dismissal` (
	`key` text PRIMARY KEY NOT NULL,
	`dismissed_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "contract_dismissal_key_len" CHECK(length("contract_suggestion_dismissal"."key") BETWEEN 1 AND 250)
);
--> statement-breakpoint
CREATE TABLE `expected_amount` (
	`id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`direction` text NOT NULL,
	`date` text NOT NULL,
	`account_id` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "expected_label_len" CHECK(length("expected_amount"."label") BETWEEN 1 AND 80),
	CONSTRAINT "expected_amount_positive" CHECK("expected_amount"."amount_cents" > 0),
	CONSTRAINT "expected_direction" CHECK(direction IN ('out', 'in'))
);

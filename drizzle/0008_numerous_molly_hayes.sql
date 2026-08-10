DROP INDEX "notifications_order_event_key";--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_order_event_key" ON "notifications" USING btree ("order_id","event","channel");
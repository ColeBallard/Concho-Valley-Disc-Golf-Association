import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  displayName: text("display_name"),
  email: text("email"),
  profilePicture: text("profile_picture"),
  isPrivate: boolean("is_private").default(false),
  emailNotifications: boolean("email_notifications").default(false),
  emailWeeklyUpdates: boolean("email_weekly_updates").default(false),
  emailNewAnnouncements: boolean("email_new_announcements").default(false),
  emailNewForumThreads: boolean("email_new_forum_threads").default(false),
  udiscUsername: text("udisc_username"),
  pdgaNumber: text("pdga_number"),
  pdgaRating: integer("pdga_rating"),
  pdgaLastScraped: timestamp("pdga_last_scraped"),
  role: text("role").default("user"),
  mustSetPassword: boolean("must_set_password").default(false),
  isBanned: boolean("is_banned").default(false),
  banExpiry: timestamp("ban_expiry"),
  banReason: text("ban_reason"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const forumThreads = pgTable("forum_threads", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  authorId: integer("author_id").notNull().references(() => users.id),
  isPinned: boolean("is_pinned").default(false),
  isLocked: boolean("is_locked").default(false),
  pollQuestion: text("poll_question"),
  attachments: text("attachments").array(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const forumComments = pgTable("forum_comments", {
  id: serial("id").primaryKey(),
  content: text("content").notNull(),
  threadId: integer("thread_id").notNull().references(() => forumThreads.id, { onDelete: "cascade" }),
  authorId: integer("author_id").notNull().references(() => users.id),
  attachments: text("attachments").array(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const forumPollOptions = pgTable("forum_poll_options", {
  id: serial("id").primaryKey(),
  threadId: integer("thread_id").notNull().references(() => forumThreads.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  sortOrder: integer("sort_order").default(0),
});

export const forumPollVotes = pgTable("forum_poll_votes", {
  id: serial("id").primaryKey(),
  optionId: integer("option_id").notNull().references(() => forumPollOptions.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id),
  threadId: integer("thread_id").notNull().references(() => forumThreads.id, { onDelete: "cascade" }),
});

export const forumReactions = pgTable("forum_reactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  threadId: integer("thread_id").references(() => forumThreads.id, { onDelete: "cascade" }),
  commentId: integer("comment_id").references(() => forumComments.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
});

export const announcements = pgTable("announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  imageUrl: text("image_url"),
  imageCaption: text("image_caption"),
  type: text("type").default("custom"),
  authorId: integer("author_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const clubOfficers = pgTable("club_officers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  position: text("position").notNull(),
  imageUrl: text("image_url"),
  bio: text("bio"),
  sortOrder: integer("sort_order").default(0),
  userId: integer("user_id").references(() => users.id),
});

export const clubSponsors = pgTable("club_sponsors", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  logoUrl: text("logo_url"),
  websiteUrl: text("website_url"),
  description: text("description"),
  sortOrder: integer("sort_order").default(0),
});

export const clubInfo = pgTable("club_info", {
  id: serial("id").primaryKey(),
  summary: text("summary").notNull(),
  bylawsUrl: text("bylaws_url"),
  membershipShirtUrl: text("membership_shirt_url"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const historyEvents = pgTable("history_events", {
  id: serial("id").primaryKey(),
  year: integer("year").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url"),
  imageCaption: text("image_caption"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const leagues = pgTable("leagues", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  udiscUrl: text("udisc_url"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});


export const leagueEvents = pgTable("league_events", {
  id: serial("id").primaryKey(),
  leagueId: integer("league_id").references(() => leagues.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  date: timestamp("date"),
  courseName: text("course_name"),
  isFinished: boolean("is_finished").default(false),
  isTeamEvent: boolean("is_team_event").default(false),
  udiscShortId: text("udisc_short_id"),
  udiscEventPath: text("udisc_event_path"),
});

export const leaguePlayers = pgTable("league_players", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  udiscName: text("udisc_name"),
  leagueId: integer("league_id").notNull().references(() => leagues.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => users.id),
});

export const leagueResults = pgTable("league_results", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull().references(() => leagueEvents.id, { onDelete: "cascade" }),
  playerId: integer("player_id").notNull().references(() => leaguePlayers.id, { onDelete: "cascade" }),
  score: integer("score"),
  position: integer("position"),
  par: integer("par"),
  division: text("division"),
  isDnf: boolean("is_dnf").default(false),
});

export const leagueStandings = pgTable("league_standings", {
  id: serial("id").primaryKey(),
  leagueId: integer("league_id").notNull().references(() => leagues.id, { onDelete: "cascade" }),
  division: text("division").notNull(),
  rank: integer("rank").notNull(),
  playerName: text("player_name").notNull(),
  udiscName: text("udisc_name"),
  totalPoints: integer("total_points"),
  scrapedAt: timestamp("scraped_at").defaultNow(),
});

export const scrapeLog = pgTable("scrape_log", {
  id: serial("id").primaryKey(),
  leagueId: integer("league_id").references(() => leagues.id),
  startedAt: timestamp("started_at").defaultNow(),
  completedAt: timestamp("completed_at"),
  duration: integer("duration"),
  status: text("status").default("running"),
  eventsScraped: integer("events_scraped").default(0),
  playersScraped: integer("players_scraped").default(0),
  errorMessage: text("error_message"),
});

export const hitCounter = pgTable("hit_counter", {
  id: serial("id").primaryKey(),
  count: integer("count").default(0),
});

export const pdgaPlayerEvents = pgTable("pdga_player_events", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  pdgaNumber: text("pdga_number").notNull(),
  eventId: text("event_id").notNull(),
  eventName: text("event_name").notNull(),
  division: text("division"),
  divisionName: text("division_name"),
  place: integer("place"),
  points: text("points"),
  tier: text("tier"),
  startDate: text("start_date"),
  endDate: text("end_date"),
  location: text("location"),
  playerRating: integer("player_rating"),
  par: integer("par"),
  totalScore: integer("total_score"),
  rounds: text("rounds"),
  year: integer("year"),
  scrapedAt: timestamp("scraped_at").defaultNow(),
});

export const transactionCategories = pgTable("transaction_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
});

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  amount: integer("amount").notNull(),
  leagueEventId: integer("league_event_id").references(() => leagueEvents.id),
  createdBy: integer("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const membershipApplications = pgTable("membership_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  mailingAddress: text("mailing_address"),
  shirtSize: text("shirt_size"),
  shirtMaterial: text("shirt_material"),
  membershipType: text("membership_type").default("single"),
  clubGoal: text("club_goal"),
  wantsQuarterlyReport: boolean("wants_quarterly_report").default(false),
  wantsVolunteer: boolean("wants_volunteer").default(false),
  familyMemberIds: integer("family_member_ids").array(),
  familyMemberShirtSizes: text("family_member_shirt_sizes").array(),
  familyMemberShirtMaterials: text("family_member_shirt_materials").array(),
  status: text("status").default("pending"),
  duesPaid: boolean("dues_paid").default(false),
  paymentMethod: text("payment_method").default("in_person"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMembershipApplicationSchema = createInsertSchema(membershipApplications).pick({
  fullName: true,
  email: true,
  phone: true,
  mailingAddress: true,
  shirtSize: true,
  shirtMaterial: true,
  membershipType: true,
  clubGoal: true,
  wantsQuarterlyReport: true,
  wantsVolunteer: true,
  familyMemberIds: true,
  paymentMethod: true,
}).extend({
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email("A valid email address is required"),
  phone: z.string().optional(),
  mailingAddress: z.string().optional(),
  shirtSize: z.string().min(1, "Please select a shirt size"),
  shirtMaterial: z.string().min(1, "Please select a shirt material"),
  membershipType: z.enum(["single", "family"]).default("single"),
  clubGoal: z.string().optional(),
  wantsQuarterlyReport: z.boolean().default(false),
  wantsVolunteer: z.boolean().default(false),
  familyMemberIds: z.array(z.number()).optional(),
  familyMemberShirtSizes: z.array(z.string()).optional(),
  familyMemberShirtMaterials: z.array(z.string()).optional(),
  paymentMethod: z.enum(["in_person", "electronic"]).default("in_person"),
});

export type MembershipApplication = typeof membershipApplications.$inferSelect;
export type InsertMembershipApplication = z.infer<typeof insertMembershipApplicationSchema>;

export const shirtInventory = pgTable("shirt_inventory", {
  id: serial("id").primaryKey(),
  size: text("size").notNull(),
  material: text("material").notNull(),
  quantity: integer("quantity").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertShirtInventorySchema = createInsertSchema(shirtInventory).omit({ id: true, createdAt: true });
export type ShirtInventoryItem = typeof shirtInventory.$inferSelect;
export type InsertShirtInventoryItem = z.infer<typeof insertShirtInventorySchema>;

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  email: true,
});

export const registerUserSchema = insertUserSchema.extend({
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  email: z.string().email("A valid email address is required"),
});

export const insertThreadSchema = createInsertSchema(forumThreads).pick({
  title: true,
  content: true,
  attachments: true,
});

export const insertCommentSchema = createInsertSchema(forumComments).pick({
  content: true,
  threadId: true,
  attachments: true,
});

export const insertAnnouncementSchema = createInsertSchema(announcements).pick({
  title: true,
  content: true,
  imageUrl: true,
  imageCaption: true,
  type: true,
});

export const insertOfficerSchema = createInsertSchema(clubOfficers).pick({
  name: true,
  position: true,
  imageUrl: true,
  bio: true,
  sortOrder: true,
  userId: true,
});

export const insertSponsorSchema = createInsertSchema(clubSponsors).pick({
  name: true,
  logoUrl: true,
  websiteUrl: true,
  description: true,
  sortOrder: true,
});

export const insertHistoryEventSchema = createInsertSchema(historyEvents).pick({
  year: true,
  title: true,
  description: true,
  imageUrl: true,
  imageCaption: true,
});

export const insertLeagueSchema = createInsertSchema(leagues).pick({
  name: true,
  udiscUrl: true,
});

export const insertTransactionCategorySchema = createInsertSchema(transactionCategories).pick({
  name: true,
});

export const insertTransactionSchema = createInsertSchema(transactions).pick({
  type: true,
  category: true,
  description: true,
  amount: true,
  leagueEventId: true,
});

export const kanbanBuckets = pgTable("kanban_buckets", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  color: text("color").default("#6366f1"),
  sortOrder: integer("sort_order").default(0),
});

export const kanbanItems = pgTable("kanban_items", {
  id: serial("id").primaryKey(),
  bucketId: integer("bucket_id").notNull().references(() => kanbanBuckets.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  dueDate: timestamp("due_date"),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kanbanItemAssignees = pgTable("kanban_item_assignees", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull().references(() => kanbanItems.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
});

export const kanbanSubtasks = pgTable("kanban_subtasks", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull().references(() => kanbanItems.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  isCompleted: boolean("is_completed").default(false),
  sortOrder: integer("sort_order").default(0),
});

export const kanbanLabels = pgTable("kanban_labels", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  color: text("color").default("#6366f1"),
});

export const kanbanItemLabels = pgTable("kanban_item_labels", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull().references(() => kanbanItems.id, { onDelete: "cascade" }),
  labelId: integer("label_id").notNull().references(() => kanbanLabels.id, { onDelete: "cascade" }),
});

export const kanbanAttachments = pgTable("kanban_attachments", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull().references(() => kanbanItems.id, { onDelete: "cascade" }),
  fileUrl: text("file_url").notNull(),
  fileName: text("file_name").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertKanbanBucketSchema = createInsertSchema(kanbanBuckets).pick({
  name: true,
  color: true,
  sortOrder: true,
});

export const insertKanbanItemSchema = createInsertSchema(kanbanItems).pick({
  bucketId: true,
  title: true,
  description: true,
  dueDate: true,
  sortOrder: true,
});

export const insertKanbanSubtaskSchema = createInsertSchema(kanbanSubtasks).pick({
  itemId: true,
  title: true,
  sortOrder: true,
});

export const updateProfileSchema = z.object({
  displayName: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  isPrivate: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
  emailWeeklyUpdates: z.boolean().optional(),
  emailNewAnnouncements: z.boolean().optional(),
  emailNewForumThreads: z.boolean().optional(),
  udiscUsername: z.string().optional(),
  pdgaNumber: z.string().optional().nullable(),
  profilePicture: z.string().refine(
    (val) => !val || val.startsWith("data:image/"),
    { message: "Profile picture must be a valid image" }
  ).optional().nullable(),
});

export const MARKETPLACE_CATEGORIES = [
  "Discs",
  "Bags & Carts",
  "Baskets",
  "Apparel",
  "Accessories",
  "Club Merch",
] as const;

export const APPAREL_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"] as const;

export const CLUB_SHIRT_INVENTORY_SOURCE = "club_shirt_inventory" as const;

export const MARKETPLACE_INVENTORY_SOURCES = [CLUB_SHIRT_INVENTORY_SOURCE] as const;

export const MARKETPLACE_CONDITIONS = [
  "New",
  "Like New",
  "Good",
  "Used",
] as const;

export const MARKETPLACE_STATUSES = ["available", "pending", "sold"] as const;

export const MARKETPLACE_PAYMENT_METHODS = [
  "in_person",
  "venmo",
  "cash_app",
  "paypal",
  "zelle",
] as const;

export const MARKETPLACE_FULFILLMENT_METHODS = ["pickup", "shipping"] as const;

export const MARKETPLACE_REQUEST_TYPES = ["buy_now", "offer"] as const;

export const MARKETPLACE_REQUEST_STATUSES = [
  "pending",
  "countered",
  "accepted",
  "declined",
  "withdrawn",
  "completed",
] as const;

export const marketplaceListings = pgTable("shop_listings", {
  id: serial("id").primaryKey(),
  sellerId: integer("seller_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  priceCents: integer("price_cents"),
  category: text("category").notNull(),
  condition: text("condition"),
  status: text("status").notNull().default("available"),
  discBrand: text("disc_brand"),
  discMoldPlastic: text("disc_mold_plastic"),
  discWeightGrams: integer("disc_weight_grams"),
  apparelSize: text("apparel_size"),
  apparelMaterial: text("apparel_material"),
  inventorySource: text("inventory_source"),
  imageUrl: text("image_url"),
  allowPickup: boolean("allow_pickup").notNull().default(true),
  pickupLocation: text("pickup_location"),
  allowShipping: boolean("allow_shipping").notNull().default(false),
  shippingCostCents: integer("shipping_cost_cents"),
  acceptsOffers: boolean("accepts_offers").notNull().default(true),
  acceptsInPerson: boolean("accepts_in_person").notNull().default(true),
  acceptsVenmo: boolean("accepts_venmo").notNull().default(false),
  venmoHandle: text("venmo_handle"),
  acceptsCashApp: boolean("accepts_cash_app").notNull().default(false),
  cashAppTag: text("cash_app_tag"),
  acceptsPaypal: boolean("accepts_paypal").notNull().default(false),
  paypalHandle: text("paypal_handle"),
  acceptsZelle: boolean("accepts_zelle").notNull().default(false),
  zelleInfo: text("zelle_info"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const marketplaceRequests = pgTable("shop_requests", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id").notNull().references(() => marketplaceListings.id, { onDelete: "cascade" }),
  buyerId: integer("buyer_id").references(() => users.id, { onDelete: "set null" }),
  buyerName: text("buyer_name").notNull(),
  buyerEmail: text("buyer_email").notNull(),
  buyerPhone: text("buyer_phone"),
  requestType: text("request_type").notNull().default("buy_now"),
  offerAmountCents: integer("offer_amount_cents").notNull().default(0),
  shippingCostCents: integer("shipping_cost_cents").notNull().default(0),
  fulfillmentMethod: text("fulfillment_method").notNull().default("pickup"),
  shippingName: text("shipping_name"),
  shippingAddress: text("shipping_address"),
  paymentMethod: text("payment_method").notNull(),
  message: text("message"),
  selectedSize: text("selected_size"),
  selectedMaterial: text("selected_material"),
  lastOfferBy: text("last_offer_by").notNull().default("buyer"),
  counterNote: text("counter_note"),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const marketplaceRequestMessages = pgTable("shop_request_messages", {
  id: serial("id").primaryKey(),
  requestId: integer("request_id").notNull().references(() => marketplaceRequests.id, { onDelete: "cascade" }),
  senderId: integer("sender_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  messageType: text("message_type").notNull().default("chat"),
  createdAt: timestamp("created_at").defaultNow(),
});

const imageUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("/uploads/") ||
      val.startsWith("data:image/") ||
      val.startsWith("https://") ||
      val.startsWith("http://"),
    { message: "Image must be an uploaded file or a valid http(s) URL" }
  )
  .optional()
  .nullable();

const marketplaceListingBaseSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(120, "Title must be under 120 characters"),
  description: z.string().trim().min(5, "Description must be at least 5 characters").max(2000, "Description must be under 2000 characters"),
  priceCents: z
    .number()
    .int("Price must be a valid amount")
    .min(0, "Price cannot be negative")
    .max(1000000, "Price is too high")
    .nullable()
    .optional(),
  category: z.enum(MARKETPLACE_CATEGORIES),
  condition: z.enum(MARKETPLACE_CONDITIONS).nullable().optional(),
  status: z.enum(MARKETPLACE_STATUSES).optional(),
  discBrand: z.string().trim().max(80).optional().nullable(),
  discMoldPlastic: z.string().trim().max(100).optional().nullable(),
  discWeightGrams: z.number().int().min(50, "Weight must be between 50g and 250g").max(250, "Weight must be between 50g and 250g").optional().nullable(),
  apparelSize: z.string().trim().max(40, "Size must be under 40 characters").optional().nullable(),
  apparelMaterial: z.string().trim().max(80, "Material must be under 80 characters").optional().nullable(),
  inventorySource: z.enum(MARKETPLACE_INVENTORY_SOURCES).optional().nullable(),
  imageUrl: imageUrlSchema,
  allowPickup: z.boolean().default(true),
  pickupLocation: z.string().trim().max(200).optional().nullable(),
  allowShipping: z.boolean().default(false),
  shippingCostCents: z.number().int().min(0, "Shipping cost cannot be negative").max(50000, "Shipping cost is too high").optional().nullable(),
  acceptsOffers: z.boolean().default(true),
  acceptsInPerson: z.boolean().default(true),
  acceptsVenmo: z.boolean().default(false),
  venmoHandle: z.string().trim().max(80).optional().nullable(),
  acceptsCashApp: z.boolean().default(false),
  cashAppTag: z.string().trim().max(80).optional().nullable(),
  acceptsPaypal: z.boolean().default(false),
  paypalHandle: z.string().trim().max(160).optional().nullable(),
  acceptsZelle: z.boolean().default(false),
  zelleInfo: z.string().trim().max(160).optional().nullable(),
});

export const insertMarketplaceListingSchema = marketplaceListingBaseSchema
  .refine(
    (data) => data.allowPickup || data.allowShipping,
    { message: "Select at least one fulfillment option (Local Pickup or Shipping)", path: ["allowPickup"] }
  )
  .refine(
    (data) =>
      data.acceptsInPerson ||
      data.acceptsVenmo ||
      data.acceptsCashApp ||
      data.acceptsPaypal ||
      data.acceptsZelle,
    { message: "Select at least one accepted payment method", path: ["acceptsInPerson"] }
  )
  .refine(
    (data) => !data.acceptsVenmo || (data.venmoHandle && data.venmoHandle.trim().length > 0),
    { message: "Enter your Venmo handle when Venmo is enabled", path: ["venmoHandle"] }
  )
  .refine(
    (data) => !data.acceptsCashApp || (data.cashAppTag && data.cashAppTag.trim().length > 0),
    { message: "Enter your Cash App $cashtag when Cash App is enabled", path: ["cashAppTag"] }
  )
  .refine(
    (data) => !data.acceptsPaypal || (data.paypalHandle && data.paypalHandle.trim().length > 0),
    { message: "Enter your PayPal.me link or email when PayPal is enabled", path: ["paypalHandle"] }
  )
  .refine(
    (data) => !data.acceptsZelle || (data.zelleInfo && data.zelleInfo.trim().length > 0),
    { message: "Enter your Zelle email or phone when Zelle is enabled", path: ["zelleInfo"] }
  );

export const updateMarketplaceListingSchema = marketplaceListingBaseSchema.partial();

export const insertMarketplaceRequestSchema = z
  .object({
    buyerName: z.string().trim().min(2, "Your name is required").max(100),
    buyerEmail: z.string().trim().email("A valid email address is required"),
    buyerPhone: z.string().trim().max(30).optional().nullable(),
    requestType: z.enum(MARKETPLACE_REQUEST_TYPES).default("buy_now"),
    offerAmountCents: z.number().int("Offer amount must be valid").min(0, "Offer cannot be negative").max(1000000).optional(),
    fulfillmentMethod: z.enum(MARKETPLACE_FULFILLMENT_METHODS).default("pickup"),
    shippingName: z.string().trim().max(120).optional().nullable(),
    shippingAddress: z.string().trim().max(500).optional().nullable(),
    paymentMethod: z.enum(MARKETPLACE_PAYMENT_METHODS),
    message: z.string().trim().max(1000, "Message must be under 1000 characters").optional().nullable(),
    selectedSize: z.string().trim().max(40, "Size must be under 40 characters").optional().nullable(),
    selectedMaterial: z.string().trim().max(80, "Material must be under 80 characters").optional().nullable(),
  })
  .refine(
    (data) =>
      data.fulfillmentMethod !== "shipping" ||
      (!!data.shippingName && data.shippingName.trim().length >= 2 && !!data.shippingAddress && data.shippingAddress.trim().length >= 8),
    {
      message: "Recipient name and full shipping address are required when requesting shipping",
      path: ["shippingAddress"],
    }
  );

export const marketplaceRequestActionSchema = z.object({
  action: z.enum(["accept", "counter", "decline", "withdraw", "complete", "reopen"]),
  counterAmountCents: z.number().int().min(0, "Counter amount cannot be negative").max(1000000).optional(),
  note: z.string().trim().max(1000).optional().nullable(),
});

export const insertMarketplaceRequestMessageSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty").max(2000, "Message is too long"),
});

export type ApparelSize = (typeof APPAREL_SIZES)[number];
export type MarketplaceInventorySource = (typeof MARKETPLACE_INVENTORY_SOURCES)[number];
export type MarketplaceCategory = (typeof MARKETPLACE_CATEGORIES)[number];
export type MarketplaceCondition = (typeof MARKETPLACE_CONDITIONS)[number];
export type MarketplaceStatus = (typeof MARKETPLACE_STATUSES)[number];
export type MarketplacePaymentMethod = (typeof MARKETPLACE_PAYMENT_METHODS)[number];
export type MarketplaceFulfillmentMethod = (typeof MARKETPLACE_FULFILLMENT_METHODS)[number];
export type MarketplaceRequestType = (typeof MARKETPLACE_REQUEST_TYPES)[number];
export type MarketplaceRequestStatus = (typeof MARKETPLACE_REQUEST_STATUSES)[number];
export type MarketplaceListing = typeof marketplaceListings.$inferSelect;
export type InsertMarketplaceListing = z.infer<typeof insertMarketplaceListingSchema>;
export type MarketplaceRequest = typeof marketplaceRequests.$inferSelect;
export type InsertMarketplaceRequest = z.infer<typeof insertMarketplaceRequestSchema>;
export type MarketplaceRequestMessage = typeof marketplaceRequestMessages.$inferSelect;

export type MarketplaceListingWithSeller = MarketplaceListing & {
  sellerName: string;
  sellerUsername: string;
  sellerProfilePicture: string | null;
  pendingRequestCount: number;
  variantOptions?: ShirtInventoryItem[] | null;
};

export type MarketplaceRequestWithListing = MarketplaceRequest & {
  listingTitle: string;
  listingPriceCents: number | null;
  listingImageUrl: string | null;
  listingStatus: string;
  listingInventorySource: string | null;
  listingPickupLocation: string | null;
  listingAllowPickup: boolean;
  listingAllowShipping: boolean;
  listingShippingCostCents: number | null;
  sellerName: string;
  sellerId: number;
  acceptsInPerson: boolean;
  acceptsVenmo: boolean;
  venmoHandle: string | null;
  acceptsCashApp: boolean;
  cashAppTag: string | null;
  acceptsPaypal: boolean;
  paypalHandle: string | null;
  acceptsZelle: boolean;
  zelleInfo: string | null;
  messageCount: number;
};

export type MarketplaceRequestMessageWithSender = MarketplaceRequestMessage & {
  senderName: string;
  senderUsername: string;
  senderRole: "buyer" | "seller" | "admin";
};

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type ForumThread = typeof forumThreads.$inferSelect;
export type ForumComment = typeof forumComments.$inferSelect;
export type ForumReaction = typeof forumReactions.$inferSelect;
export type Announcement = typeof announcements.$inferSelect;
export type AnnouncementWithAuthor = Announcement & { authorDisplay: string | null };
export type ClubOfficer = typeof clubOfficers.$inferSelect;
export type ClubSponsor = typeof clubSponsors.$inferSelect;
export type ClubInfoRecord = typeof clubInfo.$inferSelect;
export type HistoryEvent = typeof historyEvents.$inferSelect;
export type League = typeof leagues.$inferSelect;
export type LeagueEvent = typeof leagueEvents.$inferSelect;
export type LeaguePlayer = typeof leaguePlayers.$inferSelect;
export type LeagueResult = typeof leagueResults.$inferSelect;
export type LeagueStanding = typeof leagueStandings.$inferSelect;
export type ScrapeLogEntry = typeof scrapeLog.$inferSelect;
export type ForumPollOption = typeof forumPollOptions.$inferSelect;
export type ForumPollVote = typeof forumPollVotes.$inferSelect;
export type TransactionCategory = typeof transactionCategories.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type KanbanBucket = typeof kanbanBuckets.$inferSelect;
export type KanbanItem = typeof kanbanItems.$inferSelect;
export type KanbanItemAssignee = typeof kanbanItemAssignees.$inferSelect;
export type KanbanSubtask = typeof kanbanSubtasks.$inferSelect;
export type KanbanLabel = typeof kanbanLabels.$inferSelect;
export type KanbanItemLabel = typeof kanbanItemLabels.$inferSelect;
export type KanbanAttachment = typeof kanbanAttachments.$inferSelect;

export type KanbanItemWithDetails = KanbanItem & {
  assignees: (KanbanItemAssignee & { user: { id: number; username: string; displayName: string | null } })[];
  subtasks: KanbanSubtask[];
  labels: (KanbanItemLabel & { label: KanbanLabel })[];
  attachments: KanbanAttachment[];
};

export type KanbanBucketWithItems = KanbanBucket & {
  items: KanbanItemWithDetails[];
};

export type PdgaPlayerEvent = typeof pdgaPlayerEvents.$inferSelect;

# Application Understanding Document

## Product: KalaSetu – National Digital Art Marketplace

## 1. Product Vision

KalaSetu is a structured digital marketplace built exclusively for Indian artists to sell original
artwork directly to buyers across India in a secure, controlled, and scalable manner.
The platform addresses the current gaps in the art ecosystem:
● Artists rely on informal channels such as social media DMs.
● Galleries charge high commissions.
● Buyers lack payment security and structured dispute handling.
● There is no centralized national platform focused solely on original Indian artwork.
KalaSetu positions itself as a trusted intermediary that controls payments, logistics, dispute
management, and user interactions while ensuring artist privacy and platform commission
integrity.

## 2. Platform Structure

The system will consist of four primary components:

### 2.1 Buyer Mobile Application (Android & iOS)

This application functions as a modern e-commerce platform where buyers can:
● Discover artists and artworks
● Search and filter by price, medium, style, or artist
● View artwork details
● Add products to cart
● Complete payment using Razorpay (UPI, Card, Net Banking)
● Track order status


● Raise support requests
● Rate and review purchases
The buyer experience is streamlined, secure, and fully platform-controlled.

### 2.2 Artist Mobile Application (Android & iOS)

This application functions similarly to a seller management platform where artists can:
● Register and complete identity verification
● Create and manage their profile
● Upload artwork
● Edit artwork details
● Manage pricing and shipping configuration
● List single-piece originals or multiple quantities
● View orders
● Track earnings and payout status
Artists do not have access to buyer contact information and cannot communicate directly
with buyers.

### 2.3 Web-Based Admin Panel

The admin system is a web-only platform and serves as the operational control center.
The admin panel includes:
● Artist approval and verification management
● Order management
● Escrow control and payout release
● Commission configuration
● Sales analytics and reporting
● Marketing controls


```
● Pricing oversight
● GST invoice generation
● Support ticket management
● Role-Based Access Control (RBAC)
● Detailed activity logging and audit trail
```
### 2.4 Landing Page (Pre-Launch Phase)

Before full platform release, a landing page will be created to:
● Introduce KalaSetu
● Explain the concept and vision
● Collect early user registrations
● Build a waitlist of artists and buyers
● Capture email and contact details for launch marketing
This helps validate demand and build early traction.

## 3. Marketplace Model and Platform Control

KalaSetu is intentionally designed to prevent direct buyer-seller communication.
The following data will remain hidden:
● Artist phone number
● Artist address
● Personal contact information
● Direct messaging capability
All interactions, logistics, payments, and dispute handling are managed by the platform. This
ensures:
● Commission protection


● Privacy protection
● Fraud prevention
● Structured transaction flow
KalaSetu owns the payment and logistics layer.

## 4. Order and Logistics Flow

### 4.1 Order Placement

1. Buyer selects artwork.
2. Adds to cart.
3. Completes payment through Razorpay.
4. Full payment is received in the platform’s account.

### 4.2 Artwork Collection

The artist will send the artwork only after a successful order is placed.
The internal team will:
● Coordinate collection from the artist
● Handle packaging
● Manage quality checks if required
● Arrange shipping through logistics partners
● Update tracking information in the system
Artists do not ship directly to buyers.

### 4.3 Shipping Cost Configuration

Shipping cost will be borne by the buyer.
The artist can decide:
● Whether shipping cost is included in artwork price


● Or added separately at checkout
This setting is configurable during artwork listing.

### 4.4 Escrow and Payout Logic

● Buyer pays full amount at checkout.
● Platform holds payment.
● After successful delivery confirmation, payout is scheduled.
● Payout is released after delivery confirmation plus a predefined number of days.
● Commission is automatically deducted before releasing funds to the artist.
Commission percentage is configurable from the admin panel.

## 5. Returns and Damage Policy

Returns are allowed only in cases of physical damage during shipping.
Return process:

1. Buyer raises support request within the allowed time.
2. Buyer provides evidence (images).
3. Support team reviews the case.
4. If approved:
    ○ Reverse logistics is arranged.
    ○ Refund is processed.
5. If rejected:
    ○ Order is marked completed.
Returns for change of mind or aesthetic preference are not allowed.

## 6. Support System

Both buyers and artists can raise support tickets within the application.


Support system features:
● Ticket creation
● Image attachments
● Status tracking
● Email notifications
● Internal team assignment
● Resolution notes
All support operations are handled through the admin panel.

## 7. Role-Based Access Control (RBAC)

The admin panel will implement structured access control.
Roles may include:
● Super Admin
● Support Team
● Sales Team
● Marketing Team
● Operations Team
Each role will have limited permissions according to operational responsibilities.
For example:
● Support Team → Ticket management
● Sales Team → Revenue dashboards
● Marketing Team → Campaign management
● Super Admin → Full access


## 8. Audit Logs and System Tracking

The system will maintain detailed logs of all administrative and operational actions, including:
● Ticket creation and updates
● Order status changes
● Payout releases
● Commission updates
● Artist approval or suspension
● Role modifications
Each log entry will include:
● User performing action
● Timestamp
● Action description
● Previous and updated values (where applicable)
This ensures accountability and operational transparency.

## 9. GST and Invoicing

GST invoices will be automatically generated for:
● Buyer purchases
● Commission calculations
● Platform reporting
Invoices will be accessible from relevant dashboards.

## 10. Revenue Model

KalaSetu operates on a commission-based model.


● No upfront listing fees for artists.
● Platform earns a percentage on each sale.
● Commission percentage configurable by admin.
Revenue scales proportionally with transaction volume.

## 11. Future Enhancements

Future roadmap may include:
● Custom artwork request feature
Buyers can request custom artwork based on an artist’s portfolio.
Communication will remain platform-controlled.
● Sponsored listings
● Featured artists
● Subscription plans
● AI-based recommendations
● Expanded logistics support
● Web marketplace

## 12. Long-Term Objective

KalaSetu aims to become India’s largest structured art marketplace by:
● Empowering independent artists
● Ensuring fair earnings
● Providing buyer protection
● Maintaining strict platform governance
● Building national trust in original art commerce


# 13. Estimated Cost & Financial Planning

# (Year 1 & Year 2)

This section outlines the expected infrastructure and operational costs for launching and
running KalaSetu during the first two years.
All currency conversions are calculated at an approximate rate of:
1 USD ≈ ₹90 INR

## 13.1 App Store Registration Costs

### Apple App Store

● Annual Developer Fee: $99/year
● Approximate Cost: ₹8,910 per year
This fee must be renewed every year to keep the app live on the App Store.

### Google Play Store

● One-time Developer Registration Fee: $
● Approximate Cost: ₹2,250 (one-time)
This is paid only once.

### Store Cost Summary

```
Year Apple Google Total
Year 1 ₹8,910 ₹2,250 ₹11,
Year 2 ₹8,910 — ₹8,
```

## 13.2 Cloudflare R2 – Image Storage Cost

Cloudflare R2 pricing:
● $0.015 per GB per month
● Approximate ₹1.35 per GB per month
● Approximate ₹16 per GB per year
Cloudflare R2 also provides:
● 10 GB free storage
● No egress charges (major advantage)
● Free tier request limits

### Storage Cost Estimation

If each artwork image is assumed at up to 700 MB (~0.7 GB):
Example calculation:
If 1,000 artworks are uploaded:
● Total storage = 700 GB
● Monthly cost ≈ 700 × ₹1.35 = ₹
● Yearly cost ≈ ₹11,

### Realistic Early-Stage Storage Expectation

In the first 6–12 months:
If the platform has:
● 200 artists
● Each uploads 5 artworks
● Total artworks = 1,


Estimated storage: ~700 GB
Estimated monthly cost: ₹900–₹1,
However, actual average artwork image size may be significantly lower if compressed
properly.

## 13.3 Backend Hosting (Vercel)

Initially, the platform can operate on:
● Vercel Free Tier
● Low-tier managed database
● Cloudflare R2 free threshold
Free tiers can support approximately:
● 1,000–3,000 active users
● Moderate API usage
● Limited traffic volume

### When Will Scaling Be Required?

Upgrade will likely be required when:
● 5,000+ registered users
● 500+ monthly active buyers
● 300+ active artists
● Consistent daily transactions
● High image traffic

### Paid Hosting Estimate (When Scaling)

If upgraded to paid tier:
**Service Estimated Monthly Cost**


```
Vercel Pro Plan ₹1,800 – ₹3,
Managed
Database
```
#### ₹1,000 – ₹3,

Storage (R2) ₹1,000 (approx at 700GB)
Estimated Total Monthly (Scaled Stage):
₹4,000 – ₹7,
Estimated Annual (Scaled Stage):
₹48,000 – ₹84,

## 13.4 Razorpay Transaction Fees

Razorpay charges approximately:
2% – 2.5% per successful transaction
Example:
If painting price = ₹5,
Razorpay fee (2%) ≈ ₹
This is deducted at time of transaction.
Important:
This is not a fixed cost.
It scales with sales volume.

## 13.5 Year 1 Cost Projection

### Scenario A: Early Stage (Using Mostly Free Plans)

```
Category Estimated Cost
App Store Fees ₹11,
Storage (small–medium) ₹3,000 – ₹8,
Hosting ₹0 – ₹12,
Total Year 1 Estimate ₹14,000 – ₹31,000 + transaction fees
```
### Scenario B: Growth Stage (Upgraded Infrastructure)

```
Category Estimated Cost
```

```
App Store Fees ₹11,
Storage ₹8,000 – ₹12,
Hosting + DB ₹48,000 – ₹84,
Total Year 1 Estimate ₹67,000 – ₹107,000 + transaction fees
```
## 13.6 Year 2 Cost Projection

```
Category Estimated Cost
Apple Renewal ₹8,
Storage ₹8,000 – ₹15,
Hosting ₹48,000 – ₹84,
Total Year 2 Estimate ₹65,000 – ₹108,000 + transaction fees
```
## 13.7 Important Observations

1. The platform can initially operate at very low infrastructure cost using free tiers.
2. Major expenses scale only when user base and transactions increase.
3. Image storage is affordable with Cloudflare R2.
4. Razorpay fees apply only when revenue is generated.
5. Infrastructure cost remains relatively low compared to potential commission revenue.


image.png
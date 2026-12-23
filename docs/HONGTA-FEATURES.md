# Hongta Tracker — feature guide

Hongta Tracker follows one job from the quotation until the money is received.

A normal job moves through these documents:

**QT** quotation → **PO** customer order (when needed) → **SO** sales order → **install** → **delivery note** → **Capex / GR** (when the customer requires it) → **IV** invoice → **BI** billing note → **RE** receipt.

Some jobs skip steps. A repair, a free job, a site visit, a damaged remake, and a stock job each have their own short form.

Open the app at `http://127.0.0.1:8088`. Sign in with an email and password. A new employee uses **พนักงานใหม่ สมัครที่นี่**, fills in a profile, and waits until an admin approves the account. The permanent admin email skips that wait.

The top bar has five work areas. The buttons beside them (follow-up, assistant, history, customers, groups, users, support) stay available in every area.

---

## 1. Sign in and my account

**What it is.** The door into the system, and the few things each person manages for themselves.

**What you can do**

- Sign in, sign out, and register a new employee.
- Set your own password. The shared starter password `123456789` is not allowed as a personal password.
- Save your name, nickname, phone, department, and position.
- Save your signature, used on printed forms.
- Ask an admin to reset a forgotten password. The system does not email a reset link.

---

## 2. Billing and collection

**What it is.** The main desk for sales and accounting. Every job card lives here.

### Dashboard

Home page for the day. It shows work waiting in each department: sales, purchasing, production, and accounting. Cards highlight what is late, what needs a document, and what needs a decision.

### Outstanding

Money the customer still owes. Filter by customer, group, and age of the debt, then export the list.

### Work path

One view of where each job sits in the flow, from quotation to receipt.

### Pipeline

The same jobs shown as columns, one column per stage, so a team can see the pile in front of them.

### Job list

A table of every job. Open a row to edit it. Search, filter, and export.

### Special steps

Extra paths that are not on every job: edit an SO, wait for a rework, wait for Capex or GR, wait to issue an invoice, credit note (SR), and debit note (DR).

### Stuck jobs

Jobs that have stopped moving, with the reason, so someone can chase them.

### Commission window

The time limit used to decide whether a sale still earns commission.

### The job card

Open any job to work on it. Inside one card you can:

- Enter the customer, the site, the owner, and the amounts (price, VAT 7%, withholding tax 3%).
- Turn each stage on or off. Optional stages include PO, deposit invoice (AI), installation, delivery note, Capex/GR, and billing note.
- Add quotation lines, photos, and files. QT and SO files must be PDF.
- Record installation rounds and who is assigned.
- Record delivery, invoice, billing, and payment.
- Print the job sheet, the production sheet, the delivery form, and the rush-job form.
- Send the job back to an earlier department when something is wrong.

**New job buttons**

| Button | Use |
| --- | --- |
| Open QT | A normal quotation |
| SX | A repair |
| SD | A damaged item made again |
| SS | A site visit |
| SF | A free job |
| Stock | A job that uses warehouse stock |

You can also import jobs from Excel, download the Excel template, and update stage status from an outstanding-SO file.

---

## 3. QT–IV flow

**What it is.** A simpler desk for the middle of the job: install, get the signature, and issue the invoice.

**What you can do**

- See a dashboard of jobs in this part of the flow.
- Open the work list and update the current step.
- See the urgent list: jobs that should be done today.

---

## 4. Installation and production (RR)

**What it is.** The desk for the factory and the install teams.

### Production board

Assign production work, see who has claimed a job, and mark it done.

### Install teams

Keep the list of installers: name, phone, zone, team size, and photos of the ID card.

### Subcontractors and suppliers

Keep the list of outside companies: name, phone, type, and notes.

### Product library

Products used on jobs: name, code, category, unit, price, and the production steps for that product.

---

## 5. Warehouse

**What it is.** Stock on hand.

**What you can do**

- Add a stock item, with a location and photos.
- Receive stock and issue stock. Each movement records who did it and when.
- Reverse or cancel a movement.
- Start a small production job that builds stock, then put the finished quantity back into the warehouse.
- Tie a stock movement to a job.

---

## 6. Petty cash

**What it is.** Small cash that staff request, a manager approves, accounting pays, and the requester clears with receipts.

**What you can do**

- Set the limit, the number of days allowed to clear, and the amount that needs a higher approval.
- Raise a request with photos of the item and any quotation.
- Approve, send back, or cancel.
- Pay, including an extra amount when the real bill is higher.
- Clear the request with the real receipt, and record change returned.
- Group cleared requests into a batch. A manager reviews the batch, then the company refills the cash.

People who have no login can use a private link (`petty-link.html`) to submit a request or to approve one with a PIN.

---

## 7. Customers and groups

### Customers

The customer list: name, code, phone, and the flags that say whether that customer needs a Capex or a GR. Jobs pick a customer from this list.

### Groups

Customer groups, used to filter reports and to set the billing method for many customers at once.

---

## 8. Follow-up tasks

**What it is.** A to-do that is not a full job card. Use it for a call, a document, or a promise.

**What you can do**

- Add a task with a document number, an owner, a note, and a status.
- Mark it done or add a later note.

---

## 9. Assistant

**What it is.** Help inside the app, plus the Lumi chat used on LINE.

### In the app

The assistant answers from the saved knowledge, the product knowledge, and the customer list. If it cannot answer, the question is saved for a person to reply. A good answer can be saved back into the knowledge list.

### Product knowledge and price list

- Product knowledge: questions and answers about products, plus a queue of questions staff have asked.
- Price list: brand, item, unit, sign price, install price, note, and photo.

### Lumi on LINE and email

These run on the server, not on the web screen:

- A LINE account that can remember a person, a group, and a task, and reply to a question.
- A second LINE account that only keeps a chat log.
- A read-only feed of that chat log for an allowed key.
- Incoming mail is matched to a QT or SO and saved as a mail-tracking note.
- A morning summary can be sent to LINE.

LINE and mail stay quiet until their keys are saved on the server.

---

## 10. History, problems, and support

### History

A log of who created, changed, or deleted a record.

### Problems in the work

Staff report a process or coordination problem. It is separate from a software bug.

### Report a software problem

Anyone can send a support ticket. A person with the support role can mark it handled and, if useful, save the answer into the assistant’s knowledge.

---

## 11. Users and admin

**What it is.** Shown only to an admin, as **จัดการผู้ใช้ · 用户管理**.

The permanent admin is the account `thanapornxie@gmail.com`. Other people become admins only when that account gives them the admin role.

**What you can do**

- See every account, department, and last sign-in.
- Approve a new employee who is waiting.
- Mark someone as resigned, or as someone who should not appear in the owner list.
- Set which pages and actions each person may use.
- Reset a person’s password to `123456789`. They must choose a new password at the next sign-in.
- Give the starter password to every person who has never set one.
- Export jobs, import jobs from Excel, and fix document-number prefixes.
- See who signed in, who refreshed the page, and who used a phone.
- Record the office network, so accounts marked “office only” can sign in only from that network.
- Look at the system as another department, to check what that department sees.

---

## 12. Printed guides

Short pages under **tutorials** explain one job each. They are reading pages. They do not save anything.

| Guide | Subject |
| --- | --- |
| Open a QT | Start a quotation |
| Open an SO | Turn a quotation into a sales order |
| Edit an SO | Change a sales order |
| Cancel an SO | Cancel a sales order |
| Site visit | An SS job |
| Free job | An SF job |
| After-sales repair | An SX job |
| Install and delivery | Installation and the delivery note |
| Billing | Issue the billing note |
| Billing and payment | Collect the money |
| Variation | A change to the agreed work |
| Warranty | Warranty work |
| Wiring | Wiring notes |

---

## Where the data is kept

The screen talks to the Hongta Java API. The API stores Hongta data in Oracle at `192.168.0.236:1521/LACONIC`.

Job cards, customers, stock, petty cash, users, and the assistant’s notes are stored as documents. Saving a job also copies the main fields (customer, amounts, stage, document numbers) into the project table, so reports can read them.

ERP orders, quotations, deliveries, invoices, and receipts stay in the existing ERP tables. The tracker does not replace those tables.

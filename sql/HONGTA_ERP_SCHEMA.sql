-- =============================================================================
-- HONGTA_ERP_SCHEMA.sql
-- Target schema : LACONIC_PGB9  @ 192.168.0.236:1521
--
-- PGB9 already has ERP masters. This script does NOT create:
--   MOD_CUSTOMER, MOD_CUST_SITE, MOD_CUST_CONTACT, MOD_CUST_SALES_REP,
--   MOD_CUSTOMER_GROUP, MOD_PAYMENT_TERM, MOD_CUSTOMER_PAYMENT,
--   ITEM_PART, ITEM_UOM, ITEM_PART_TYPE, INV_ORG_CATALOG, FM_TAX,
--   OM_QUOTATION_QUOTATION, OM_OE_ORDER, OM_OE_ORDER_DETAIL,
--   OM_OE_DELIVERY, OM_OE_SHIPPING_DETAIL,
--   FM_AR_INVOICE, FM_AR_RECEIVABLE, FM_AR_PAYMENT, FM_AR_PAYMENT_DETAIL,
--   FM_AR_BILLING_ACCEPT, FM_AR_BILLING_ACCEPT_DETAIL
--
-- This script only:
--   1) CREATE Hongta extra tables (HT_*)
--   2) ALTER extra Hongta columns onto existing ERP tables (skip if exists)
--
-- Excel:
--   รายชื่อลูกค้า_2026-11-16.xlsx  sheet ลูกค้า
--   รายงาน·报表_ทั้งหมด·全部_2026-11-16.xlsx
--     QT未开SO, SO 销售, SN 销售, SX 维修, SF 免费, SS 看现场, Stock 库存
-- =============================================================================

WHENEVER SQLERROR CONTINUE

-- -----------------------------------------------------------------------------
-- Helper: add column only if missing
-- -----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE HT_ADD_COL (
  P_TABLE  VARCHAR2,
  P_COLUMN VARCHAR2,
  P_DDL    VARCHAR2
) IS
  N NUMBER;
BEGIN
  SELECT COUNT(*) INTO N
    FROM USER_TAB_COLUMNS
   WHERE TABLE_NAME  = UPPER(P_TABLE)
     AND COLUMN_NAME = UPPER(P_COLUMN);
  IF N = 0 THEN
    EXECUTE IMMEDIATE P_DDL;
  END IF;
END;
/

-- -----------------------------------------------------------------------------
-- 1) Extra columns on existing ERP tables
-- -----------------------------------------------------------------------------

BEGIN
  -- Excel ลูกค้า: ต้อง Capex · 需Capex / ต้อง GR · 需GR
  HT_ADD_COL('MOD_CUSTOMER', 'CAPEX_NEEDED_FLAG',
    'ALTER TABLE MOD_CUSTOMER ADD CAPEX_NEEDED_FLAG VARCHAR2(1) DEFAULT ''N''');
  HT_ADD_COL('MOD_CUSTOMER', 'GR_NEEDED_FLAG',
    'ALTER TABLE MOD_CUSTOMER ADD GR_NEEDED_FLAG VARCHAR2(1) DEFAULT ''N''');

  -- Excel รายงาน: AI, Capex/GR, PO extra no, สถานะปิดงาน
  HT_ADD_COL('OM_OE_ORDER', 'CLOSE_STATUS',
    'ALTER TABLE OM_OE_ORDER ADD CLOSE_STATUS VARCHAR2(80)');
  HT_ADD_COL('OM_OE_ORDER', 'CLOSE_DATE',
    'ALTER TABLE OM_OE_ORDER ADD CLOSE_DATE DATE');
  HT_ADD_COL('OM_OE_ORDER', 'CLOSE_BY',
    'ALTER TABLE OM_OE_ORDER ADD CLOSE_BY VARCHAR2(150)');
  HT_ADD_COL('OM_OE_ORDER', 'AI_NO',
    'ALTER TABLE OM_OE_ORDER ADD AI_NO VARCHAR2(80)');
  HT_ADD_COL('OM_OE_ORDER', 'CAPEX_NO',
    'ALTER TABLE OM_OE_ORDER ADD CAPEX_NO VARCHAR2(80)');
  HT_ADD_COL('OM_OE_ORDER', 'GR_NO',
    'ALTER TABLE OM_OE_ORDER ADD GR_NO VARCHAR2(80)');
  HT_ADD_COL('OM_OE_ORDER', 'BALANCE_AMOUNT',
    'ALTER TABLE OM_OE_ORDER ADD BALANCE_AMOUNT NUMBER');
END;
/

COMMENT ON COLUMN MOD_CUSTOMER.CAPEX_NEEDED_FLAG IS 'Hongta Excel ต้อง Capex · 需Capex Y/N';
COMMENT ON COLUMN MOD_CUSTOMER.GR_NEEDED_FLAG     IS 'Hongta Excel ต้อง GR · 需GR Y/N';
COMMENT ON COLUMN OM_OE_ORDER.CLOSE_STATUS        IS 'Hongta Excel สถานะปิดงาน · 结案状态';
COMMENT ON COLUMN OM_OE_ORDER.CLOSE_DATE          IS 'Hongta Excel วันที่ปิดงาน';
COMMENT ON COLUMN OM_OE_ORDER.AI_NO               IS 'Hongta Excel AI deposit no';
COMMENT ON COLUMN OM_OE_ORDER.CAPEX_NO            IS 'Hongta Excel Capex no';
COMMENT ON COLUMN OM_OE_ORDER.GR_NO               IS 'Hongta Excel GR no';
COMMENT ON COLUMN OM_OE_ORDER.BALANCE_AMOUNT      IS 'Hongta Excel ยอดคงค้าง · 应付';

-- -----------------------------------------------------------------------------
-- 2) New Hongta tables
-- -----------------------------------------------------------------------------

CREATE SEQUENCE HT_DOC_FILE_SEQ    START WITH 10000001 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE HT_ORDER_OWNER_SEQ START WITH 10000001 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE HT_ONHAND_SEQ      START WITH 10000001 INCREMENT BY 1 NOCACHE;

-- Excel QT文件 / QT文件链接 (Google Drive). Also SO/IV attachments.
CREATE TABLE HT_DOC_FILE (
  DOC_FILE_ID              NUMBER         NOT NULL,
  SOURCE_TYPE              VARCHAR2(20)   NOT NULL,
  SOURCE_ID                NUMBER         NOT NULL,
  FILE_NAME                VARCHAR2(500),
  FILE_URL                 VARCHAR2(2000),
  FILE_TYPE                VARCHAR2(20),
  CREATION_DATE            DATE,
  CREATED_BY               VARCHAR2(200),
  CONSTRAINT PK_HT_DOC_FILE PRIMARY KEY (DOC_FILE_ID)
);

COMMENT ON TABLE  HT_DOC_FILE              IS 'Hongta only. Excel QT文件 / QT文件链接.';
COMMENT ON COLUMN HT_DOC_FILE.SOURCE_TYPE  IS 'QT / SO / IV / CM';
COMMENT ON COLUMN HT_DOC_FILE.SOURCE_ID    IS 'QUOTATION_ID or ORDER_ID or INVOICE_ID';
COMMENT ON COLUMN HT_DOC_FILE.FILE_URL     IS 'Google Drive URL from Excel QT文件链接';

CREATE INDEX HT_DOC_FILE_IDX1 ON HT_DOC_FILE (SOURCE_TYPE, SOURCE_ID);

-- Excel ผู้ดูแล QT / SO / AI / Capex / IV / BI / RE
-- No FK to HR_EMPLOYEE (not always present). ORDER_ID = OM_OE_ORDER.ORDER_ID
CREATE TABLE HT_ORDER_OWNER (
  OWNER_ID                 NUMBER         NOT NULL,
  ORDER_ID                 NUMBER         NOT NULL,
  STAGE_CODE               VARCHAR2(20)   NOT NULL,
  EMPLOYEE_ID              NUMBER,
  EMPLOYEE_NAME            VARCHAR2(200),
  CONSTRAINT PK_HT_ORDER_OWNER PRIMARY KEY (OWNER_ID),
  CONSTRAINT UK_HT_ORDER_OWNER UNIQUE (ORDER_ID, STAGE_CODE),
  CONSTRAINT FK_HT_OWNER_SO FOREIGN KEY (ORDER_ID) REFERENCES OM_OE_ORDER (ORDER_ID)
);

COMMENT ON TABLE  HT_ORDER_OWNER             IS 'Hongta only. Excel ผู้ดูแล per stage.';
COMMENT ON COLUMN HT_ORDER_OWNER.STAGE_CODE  IS 'QT, SO, AI, CAPEX, IV, BI, RE';
COMMENT ON COLUMN HT_ORDER_OWNER.ORDER_ID    IS 'OM_OE_ORDER.ORDER_ID';

CREATE INDEX HT_ORDER_OWNER_IDX1 ON HT_ORDER_OWNER (ORDER_ID);

-- Excel sheet Stock 库存 (ST****)
CREATE TABLE HT_ONHAND (
  ONHAND_ID                NUMBER         NOT NULL,
  PART_ID                  NUMBER,
  PART_CODE                VARCHAR2(120),
  QTY                      NUMBER,
  WAREHOUSE_CODE           VARCHAR2(40),
  REF_ORDER_ID             NUMBER,
  REMARK                   VARCHAR2(500),
  STATUS                   VARCHAR2(20),
  CREATION_DATE            DATE,
  CREATED_BY               VARCHAR2(200),
  CONSTRAINT PK_HT_ONHAND PRIMARY KEY (ONHAND_ID),
  CONSTRAINT FK_HT_ONHAND_PART FOREIGN KEY (PART_ID) REFERENCES ITEM_PART (PART_ID)
);

COMMENT ON TABLE HT_ONHAND IS 'Hongta only. Excel sheet Stock 库存.';

CREATE INDEX HT_ONHAND_IDX1 ON HT_ONHAND (PART_ID);
CREATE INDEX HT_ONHAND_IDX2 ON HT_ONHAND (REF_ORDER_ID);

DROP PROCEDURE HT_ADD_COL;

-- -----------------------------------------------------------------------------
-- Excel -> existing ERP table (no CREATE)
-- -----------------------------------------------------------------------------
-- ลูกค้า.รหัสลูกค้า · 客户编号     -> MOD_CUSTOMER.CUSTOMER_CODE
-- ลูกค้า.ชื่อลูกค้า · 客户名称     -> MOD_CUSTOMER.CUSTOMER_NAME
-- ลูกค้า.สาขา · 分店               -> MOD_CUST_SITE.SITE_NAME
-- ลูกค้า.กลุ่ม · 组别               -> MOD_CUSTOMER_GROUP
-- ลูกค้า.ที่อยู่ · 地址             -> MOD_CUST_SITE.ADDRESS
-- ลูกค้า.โทรศัพท์ · 电话           -> MOD_CUSTOMER.TEL_1
-- ลูกค้า.เลขประจำตัวผู้เสียภาษี · 税号 -> MOD_CUSTOMER.TAX_NO
-- ลูกค้า.พนักงานขาย · 销售员       -> MOD_CUST_SALES_REP
-- ลูกค้า.เครดิต · 账期             -> MOD_PAYMENT_TERM + MOD_CUSTOMER_PAYMENT
-- ลูกค้า.ผู้ติดต่อ · 联系人         -> MOD_CUST_CONTACT.CONTACT_PERSON
--
-- รายงาน.เลขที่เอกสาร · 单号       -> OM_OE_ORDER.EO_NO
-- รายงาน.ประเภท · 类型             -> OM_OE_ORDER.ORDER_TYPE  (SO/SN/SX/SF/SS)
-- รายงาน.QT                        -> OM_QUOTATION_QUOTATION.QUOTATION_REF_NO
-- รายงาน.SO/SN                     -> OM_OE_ORDER.EO_NO
-- รายงาน.IV                        -> OM_OE_DELIVERY.INVOICE_NO / FM_AR_INVOICE.INVOICE_NO
-- รายงาน.BI                        -> FM_AR_BILLING_ACCEPT.BILLING_NO
-- รายงาน.RE                        -> FM_AR_PAYMENT.PAYMENT_CODE
-- รายงาน.SR                        -> FM_AR_PAYMENT_DETAIL (credit)
-- รายงาน.QT文件链接                -> HT_DOC_FILE.FILE_URL  SOURCE_TYPE=QT
-- =============================================================================

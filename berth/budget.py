"""Local SQLite reference ledger. D1 production integration is not implemented."""
import sqlite3
from datetime import datetime, timezone

SCHEMA='''
CREATE TABLE IF NOT EXISTS grants (id TEXT PRIMARY KEY, requests INTEGER NOT NULL CHECK(requests>=0), tokens INTEGER NOT NULL CHECK(tokens>=0), expires_at TEXT NOT NULL, revoked INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS reservations (id TEXT PRIMARY KEY, grant_id TEXT NOT NULL REFERENCES grants(id), requests INTEGER NOT NULL CHECK(requests>0), tokens INTEGER NOT NULL CHECK(tokens>0), state TEXT NOT NULL CHECK(state IN ('RESERVED','UNKNOWN','SETTLED')), actual_requests INTEGER, actual_tokens INTEGER);
'''

def initialize(connection):
    connection.execute('PRAGMA foreign_keys=ON')
    connection.executescript(SCHEMA)

def _utc(value):
    dt=datetime.fromisoformat(value.replace('Z','+00:00'))
    if dt.utcoffset() is None: raise ValueError('timezone required')
    return dt.astimezone(timezone.utc)

def reserve(connection, grant_id, reservation_id, requests, tokens, now):
    if any(type(n) is not int or n <= 0 for n in (requests,tokens)): raise ValueError('positive bounds required')
    connection.execute('BEGIN IMMEDIATE')
    try:
        grant=connection.execute('SELECT requests,tokens,expires_at,revoked FROM grants WHERE id=?',(grant_id,)).fetchone()
        if grant is None or grant[3] or _utc(now)>=_utc(grant[2]): raise ValueError('missing, revoked, or expired grant')
        prior=connection.execute('SELECT grant_id,requests,tokens FROM reservations WHERE id=?',(reservation_id,)).fetchone()
        if prior:
            if prior != (grant_id,requests,tokens): raise ValueError('idempotency conflict')
            connection.commit(); return False
        used=connection.execute("SELECT COALESCE(SUM(CASE WHEN state='SETTLED' THEN actual_requests ELSE requests END),0), COALESCE(SUM(CASE WHEN state='SETTLED' THEN actual_tokens ELSE tokens END),0) FROM reservations WHERE grant_id=?",(grant_id,)).fetchone()
        if used[0]+requests>grant[0] or used[1]+tokens>grant[1]: raise ValueError('grant exhausted')
        connection.execute("INSERT INTO reservations(id,grant_id,requests,tokens,state) VALUES (?,?,?,?,'RESERVED')",(reservation_id,grant_id,requests,tokens))
        connection.commit(); return True
    except Exception:
        connection.rollback(); raise

def settle(connection, reservation_id, actual_requests, actual_tokens):
    if any(type(n) is not int or n < 0 for n in (actual_requests,actual_tokens)): raise ValueError('known nonnegative actuals required')
    connection.execute('BEGIN IMMEDIATE')
    try:
        row=connection.execute('SELECT requests,tokens,state,actual_requests,actual_tokens FROM reservations WHERE id=?',(reservation_id,)).fetchone()
        if row is None: raise ValueError('unknown reservation')
        if row[2]=='SETTLED':
            if row[3:] != (actual_requests,actual_tokens): raise ValueError('settlement conflict')
        else:
            # Preserve overrun truth; subsequent reservations will fail closed.
            connection.execute("UPDATE reservations SET state='SETTLED',actual_requests=?,actual_tokens=? WHERE id=?",(actual_requests,actual_tokens,reservation_id))
        connection.commit()
    except Exception:
        connection.rollback(); raise

def mark_unknown(connection, reservation_id):
    cursor=connection.execute("UPDATE reservations SET state='UNKNOWN' WHERE id=? AND state='RESERVED'",(reservation_id,))
    connection.commit()
    if cursor.rowcount != 1: raise ValueError('reservation not pending')

"""SentinelX local Super Admin acceptance test.

Run on the PC hosting SentinelX, with its backend running on 127.0.0.1:8000.
No dependencies beyond Python. Credentials never leave localhost.
Creates one uniquely named QA tenant and admin, tests permissions and lifecycle,
and deactivates both at the end. No existing account or event is modified.
The inactive QA records remain because SentinelX has no delete API.
"""
import getpass
import json
import secrets
import sys
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8000"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class LocalAPI:
    def __init__(self):
        self.opener = urllib.request.build_opener(
            urllib.request.ProxyHandler({}), NoRedirect()
        )

    def request(self, method, path, token=None, body=None):
        if not path.startswith("/api/") or path.startswith("//"):
            raise ValueError("Only local SentinelX API paths are permitted.")
        headers = {"Accept": "application/json"}
        if token:
            headers["Authorization"] = "Bearer " + token
        raw = None
        if body is not None:
            raw = json.dumps(body).encode("utf-8")
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(BASE + path, data=raw,
                                     headers=headers, method=method)
        try:
            with self.opener.open(req, timeout=30) as response:
                return response.status, json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as err:
            # Do not return or print potentially sensitive validation error bodies.
            err.close()
            return err.code, {}


class TestFailure(Exception):
    pass


def run_suite(api, username, password):
    passed = 0
    skipped = 0
    failed = None
    cleanup_ok = True
    created = False
    attempted_create = False
    admin_token = None
    qa_id = None
    org_id = None
    suffix = secrets.token_hex(6)
    qa_user = "sxqa" + suffix
    qa_org = "SentinelX QA " + suffix
    qa_password = secrets.token_urlsafe(24) + "!9a"
    customer_body = {
        "organization_name": qa_org,
        "admin_name": "QA test administrator",
        "email": qa_user + "@example.com",
        "username": qa_user,
        "password": qa_password,
    }

    def check(label, condition, detail=""):
        nonlocal passed
        if not condition:
            raise TestFailure(label + (" (" + detail + ")" if detail else ""))
        passed += 1
        print(f"PASS {passed:02d}: {label}", flush=True)

    def expect(label, method, path, expected=200, token=None, body=None):
        status, data = api.request(method, path, token=token, body=body)
        check(label, status == expected, f"expected HTTP {expected}, got {status}")
        return data

    def login(name, pwd, expected=200):
        return api.request("POST", "/api/auth/login",
                           body={"username": name, "password": pwd})

    try:
        health = expect("Backend health endpoint", "GET", "/api/health")
        check("SentinelX service is healthy", health.get("status") == "healthy")

        status, session = login(username, password)
        check("Super Admin login", status == 200, f"HTTP {status}")
        check("Super Admin role confirmed",
              session.get("user", {}).get("role") == "super_admin"
              and not session.get("user", {}).get("organization_name"))
        admin_token = session["access_token"]
        session.clear()
        password = None

        orgs = expect("List existing organizations", "GET", "/api/organizations/",
                      token=admin_token)["organizations"]
        customers = expect("List existing customers", "GET", "/api/customers/",
                           token=admin_token)["customers"]
        check("Unique QA tenant and account",
              not any(o.get("name") == qa_org for o in orgs)
              and not any(c.get("username") == qa_user for c in customers))

        # Baseline may contain sensitive details. Only keep the incident ID and counts;
        # no live event content, email, token or password is printed.
        baseline = expect("Platform-wide dashboard", "GET", "/api/dashboard/stats",
                          token=admin_token)
        original_incidents = expect("Platform-wide incident list", "GET",
                                    "/api/incidents/", token=admin_token)["incidents"]
        other_number = next((i["incident_number"] for i in original_incidents
                             if i.get("organization_name") != qa_org), None)

        attempted_create = True
        result = expect("Create QA organization and customer admin", "POST",
                        "/api/customers/", expected=201, token=admin_token,
                        body=customer_body)
        qa_id = result["admin"]["id"]
        org_id = result["organization"]["id"]
        created = True
        check("Customer organization and role assigned",
              result["admin"]["username"] == qa_user
              and result["admin"]["role"] == "admin"
              and result["admin"]["organization_name"] == qa_org
              and result["organization"]["name"] == qa_org)
        expect("Duplicate customer prevented", "POST", "/api/customers/",
               expected=409, token=admin_token, body=customer_body)

        organizations = expect("Organization detail API", "GET",
                               "/api/organizations/" + org_id,
                               token=admin_token)
        check("QA organization is active", organizations["organization"]["is_active"] is True)
        customers = expect("Customer appears in platform listing", "GET",
                           "/api/customers/", token=admin_token)["customers"]
        check("QA customer is listed as active", any(c.get("id") == qa_id
              and c.get("is_active") is True for c in customers))

        status, session = login(qa_user, qa_password)
        check("New customer login", status == 200, f"HTTP {status}")
        check("Customer session role and tenant", session["user"]["role"] == "admin"
              and session["user"]["organization_name"] == qa_org)
        customer_token = session["access_token"]
        session.clear()
        stats = expect("Customer dashboard API", "GET", "/api/dashboard/stats",
                       token=customer_token)
        check("Customer dashboard isolated", stats.get("organization_name") == qa_org
              and stats.get("total_events") == 0)
        events = expect("Customer event API", "GET", "/api/events/",
                        token=customer_token)["events"]
        check("New tenant has no other organizations' events", events == [])
        incidents = expect("Customer incident API", "GET", "/api/incidents/",
                           token=customer_token)["incidents"]
        check("New tenant has no other organizations' incidents", incidents == [])
        keys = expect("Customer integrations API", "GET", "/api/integrations/api-keys",
                      token=customer_token)["api_keys"]
        check("No cross-tenant API keys", keys == [])
        expect("Customer blocked from Super Admin customer list", "GET",
               "/api/customers/", expected=403, token=customer_token)
        expect("Customer blocked from Super Admin organizations", "GET",
               "/api/organizations/", expected=403, token=customer_token)
        expect("Customer blocked from creating another customer", "POST",
               "/api/customers/", expected=403, token=customer_token, body=customer_body)
        if other_number:
            from urllib.parse import quote
            expect("Direct access to another tenant incident denied", "GET",
                   "/api/incidents/" + quote(other_number, safe=""),
                   expected=404, token=customer_token)
        else:
            skipped += 1
            print("SKIP: Direct cross-tenant incident access (no pre-existing incident).")

        status_path = "/api/customers/" + qa_id + "/status?is_active="
        expect("Deactivate QA customer", "PATCH", status_path + "false",
               token=admin_token)
        status, _ = login(qa_user, qa_password)
        check("Inactive customer cannot sign in", status == 403, f"HTTP {status}")
        expect("Inactive customer existing token denied", "GET", "/api/events/",
               expected=401, token=customer_token)
        expect("Reactivate QA customer", "PATCH", status_path + "true",
               token=admin_token)
        status, session = login(qa_user, qa_password)
        check("Reactivated customer can sign in", status == 200, f"HTTP {status}")
        customer_token = session["access_token"]
        session.clear()

        org_path = "/api/organizations/" + org_id
        expect("Deactivate QA organization", "PATCH", org_path, token=admin_token,
               body={"is_active": False})
        status, _ = login(qa_user, qa_password)
        check("Inactive organization prevents customer sign-in", status == 403,
              f"HTTP {status}")
        expect("Inactive organization existing token denied", "GET", "/api/events/",
               expected=401, token=customer_token)
        expect("Reactivate QA organization", "PATCH", org_path, token=admin_token,
               body={"is_active": True})
        status, session = login(qa_user, qa_password)
        check("Organization reactivation restores sign-in", status == 200,
              f"HTTP {status}")
        session.clear()

        global_stats = expect("Platform dashboard still accessible", "GET",
                              "/api/dashboard/stats", token=admin_token)
        check("Platform events have not decreased",
              global_stats["total_events"] >= baseline["total_events"])
    except TestFailure as exc:
        failed = str(exc)
        print("FAIL:", failed, flush=True)
    except Exception as exc:
        # Never print request bodies, authentication tokens, or passwords.
        failed = type(exc).__name__
        print("FAIL: Unexpected error:", failed, flush=True)
    finally:
        if attempted_create and admin_token:
            # Recover only the uniquely named QA records if create committed but
            # its response was lost. Never target an earlier or unrelated account.
            try:
                if not qa_id:
                    sc, data = api.request("GET", "/api/customers/", token=admin_token)
                    if sc != 200:
                        raise TestFailure("Cannot verify QA customer cleanup")
                    matches = [c for c in data["customers"]
                               if c.get("username") == qa_user
                               and c.get("organization_name") == qa_org]
                    if len(matches) == 1:
                        qa_id = matches[0]["id"]
                if not org_id:
                    sc, data = api.request("GET", "/api/organizations/", token=admin_token)
                    if sc != 200:
                        raise TestFailure("Cannot verify QA organization cleanup")
                    matches = [o for o in data["organizations"] if o.get("name") == qa_org]
                    if len(matches) == 1:
                        org_id = matches[0]["id"]
            except Exception:
                cleanup_ok = False
            for target, path, body, field in (
                ("customer", "/api/customers/" + str(qa_id) + "/status?is_active=false",
                 None, "customer"),
                ("organization", "/api/organizations/" + str(org_id),
                 {"is_active": False}, "organization"),
            ):
                identity = qa_id if target == "customer" else org_id
                if identity is None:
                    continue
                try:
                    sc, data = api.request("PATCH", path, token=admin_token, body=body)
                    ok = sc == 200 and data.get(field, {}).get("is_active") is False
                except Exception:
                    ok = False
                cleanup_ok = cleanup_ok and ok
                print(("PASS" if ok else "FAIL") + ": Cleanup - QA " + target +
                      (" inactive" if ok else " needs manual cleanup"), flush=True)
            if not cleanup_ok:
                print("MANUAL CHECK: Test tenant:", qa_org, "Test user:", qa_user)
            elif qa_id or org_id:
                print("QA records retained inactive:", qa_org, "|", qa_user)
            else:
                print("No QA records found after creation attempt.")
        customer_body.clear()
        qa_password = None
        admin_token = None
        print("-" * 52)
        print(f"CHECKS: {passed} passed, {skipped} skipped, {int(bool(failed))} failed")
        if not cleanup_ok:
            print("RESULT: FAIL (cleanup incomplete)")
        else:
            print("RESULT:", "PASS" if not failed else "FAIL")
        if created:
            print("Existing customers unchanged; no events were generated.")
    return not failed and cleanup_ok


def main():
    print("SentinelX - local Super Admin QA")
    print("Target:", BASE)
    print("Creates one QA customer + organization, then deactivates both.")
    print("No existing customer, incident, or integration will be modified.")
    print("Credentials stay on this PC; only test statuses are printed.")
    username = input("Super Admin username [superadmin]: ").strip() or "superadmin"
    password = getpass.getpass("Super Admin password: ")
    try:
        return 0 if run_suite(LocalAPI(), username, password) else 1
    finally:
        password = None


if __name__ == "__main__":
    sys.exit(main())

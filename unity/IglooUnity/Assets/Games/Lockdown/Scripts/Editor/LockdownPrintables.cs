using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Text;
using IglooCore;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Igloo.Lockdown.Editor
{
    /// <summary>
    /// Writes docs/printables/lockdown-facilitator.html from the game's own data (LockdownData and the click targets in the scene),
    /// so the paper sheet never disagrees with the game. Print it to PDF from a browser, or run
    /// chrome --headless --print-to-pdf=docs/printables/lockdown-facilitator.pdf docs/printables/lockdown-facilitator.html
    /// </summary>
    public static class LockdownPrintables
    {
        static string Docs => Path.GetFullPath(Path.Combine(Application.dataPath, "../../../docs"));
        public static string HtmlPath => Path.Combine(Docs, "printables", "lockdown-facilitator.html");

        [MenuItem("Igloo/Lockdown/Write printables")]
        public static void Generate()
        {
            var places = PlacesFromScene();
            var sb = new StringBuilder();
            string E(string s) => WebUtility.HtmlEncode(s);
            string logo = File.Exists(Path.Combine(Docs, "bfc-colour.png"))
                ? "data:image/png;base64," + Convert.ToBase64String(File.ReadAllBytes(Path.Combine(Docs, "bfc-colour.png"))) : null;

            sb.Append(@"<!doctype html><html lang=""en-GB""><head><meta charset=""utf-8""><title>Lockdown: facilitator sheet</title><style>
@page { size: A4; margin: 14mm; }
body { font-family: 'Segoe UI', Arial, sans-serif; color: #1b1f24; font-size: 10pt; line-height: 1.38; margin: 0; }
h1 { font-size: 26pt; margin: 0; color: #b3171c; letter-spacing: 1px; }
h2 { font-size: 13pt; margin: 16px 0 6px; padding-bottom: 3px; border-bottom: 2px solid #b3171c; color: #1d2b55; break-after: avoid; }
.head { display: flex; align-items: center; gap: 18px; margin-bottom: 6px; }
.head img { height: 54px; }
.sub { color: #555; font-size: 11pt; }
table { border-collapse: collapse; width: 100%; break-inside: auto; }
td, th { border: 1px solid #c9ced6; padding: 4px 7px; vertical-align: top; text-align: left; }
th { background: #eef1f6; }
tr { break-inside: avoid; }
.ans { font-weight: 700; color: #b3171c; }
.cols { display: flex; gap: 18px; align-items: flex-start; }
.cols > div { flex: 1; }
.mono { font-family: Consolas, 'Courier New', monospace; }
.note { background: #fff7d6; border-left: 4px solid #e0a400; padding: 6px 10px; margin: 8px 0; }
.page { break-before: page; }
svg text { font-family: 'Segoe UI', Arial, sans-serif; }
</style></head><body>");

            sb.Append("<div class=\"head\">");
            if (logo != null) sb.Append($"<img src=\"{logo}\" alt=\"B&amp;FC Group\">");
            sb.Append("<div><h1>LOCKDOWN</h1><div class=\"sub\">Cyber escape room · facilitator sheet · ")
              .Append($"{LockdownData.Minutes} minutes · 4–20 players · one person on the Surface</div></div></div>");

            sb.Append("<div class=\"note\">It is 09:14 at Northgate Tech. Ransomware is spreading through the network. The IT team are out and the kill switch is in the locked server room. ")
              .Append("The group must crack the 3-digit door code, get in, and cut the infected machine off the network before every file is encrypted.</div>");

            sb.Append("<h2>Before the session</h2><ol>")
              .Append("<li>Start <b>Igloo Content</b> on the Igloo PC; in ICE add the Spout source <span class=\"mono\">IglooUnity</span>. Pick <b>Lockdown</b> in the Launcher.</li>")
              .Append("<li>Cast Mouse from the Surface and click into the picture.</li>")
              .Append("<li>Facilitator menu: click the <b>wall clock above the TV</b>. Run the <b>speaker test</b> and <b>direction test</b>; use <b>Turn sound 15°</b> until the ping lines up with the marker.</li>")
              .Append("<li>Tell the group: everything is done by pointing and clicking; start with the voicemail on the desk phone; the phone also has hints.</li></ol>");

            // Map
            sb.Append("<h2>Where things are</h2><div class=\"cols\"><div>").Append(MapSvg(places)).Append("</div><div><table><tr><th>Bearing</th><th>Object</th></tr>");
            foreach (var p in places) sb.Append($"<tr><td>{p.bearing:0}°</td><td>{E(p.label)}</td></tr>");
            sb.Append("</table><p>Bearings are clockwise from the server room door (0°).</p></div></div>");

            // Answers
            sb.Append("<h2 class=\"page\">Answers</h2><table><tr><th>Step</th><th>Answer</th></tr>");
            foreach (var a in LockdownData.Answers) sb.Append($"<tr><td><b>{E(a[0])}</b></td><td>{E(a[1])}</td></tr>");
            sb.Append($"</table><p>Door code <span class=\"ans\">{LockdownData.Code}</span> · password <span class=\"ans mono\">{LockdownData.Password}</span> · cipher <span class=\"mono\">{LockdownData.Cipher}</span>, key {LockdownData.CipherKey} → <span class=\"ans\">{LockdownData.CipherAnswer}</span> · infected machine <span class=\"ans\">{LockdownData.Infected}</span> ({LockdownData.InfectedIp})</p>");

            sb.Append("<div class=\"cols\"><div><h2>The emails</h2><table><tr><th style=\"width:46%\">From</th><th>Subject</th><th style=\"width:14%\"></th></tr>");
            foreach (var e in LockdownData.Emails())
                sb.Append($"<tr><td>{E(e.Name)}<br><span class=\"mono\" style=\"font-size:8.5pt\">{E(e.Address)}</span></td><td>{E(e.Subject)}</td><td>{(e.Phish ? "<span class=\"ans\">PHISH</span>" : "genuine")}</td></tr>");
            sb.Append("</table></div><div><h2>Asset register</h2><table><tr><th>Machine</th><th>IP</th><th>User / place</th></tr>");
            foreach (var a in LockdownData.Assets)
                sb.Append($"<tr><td{(a[0] == LockdownData.Infected ? " class=\"ans\"" : "")}>{E(a[0])}</td><td class=\"mono\">{a[1]}</td><td>{E(a[2])}</td></tr>");
            sb.Append("</table></div></div>");

            sb.Append($"<h2>Penalties and bonus</h2><p>Report a genuine email −{LockdownData.WrongReportPenalty} s · click a phishing link −{LockdownData.PhishLinkPenalty} s · wrong door code −{LockdownData.WrongCodePenalty} s · ")
              .Append($"plug in the USB stick −{LockdownData.UsbPlugPenalty} s · hand it in +{LockdownData.UsbHandBonus} s · isolate the wrong machine −{LockdownData.WrongIsolatePenalty} s · three wrong passwords lock Sam's PC for 15 s.</p>");

            sb.Append("<h2>Story timeline</h2><table><tr><th>When</th><th>What happens</th><th>Line</th></tr>");
            foreach (var t in LockdownData.Timeline)
                sb.Append($"<tr><td>{E(t[0])}</td><td>{E(t[1])}</td><td>“{E(LockdownData.VoiceText(t[2]))}”</td></tr>");
            sb.Append("</table>");

            sb.Append("<h2>Hints (desk phone)</h2><p>Each topic has two hints; the second unlocks after the first. The end screen counts hints used.</p><table><tr><th>Topic</th><th>Hint 1</th><th>Hint 2</th></tr>");
            foreach (var h in LockdownData.Hints) sb.Append($"<tr><td><b>{E(h.Name)}</b></td><td>{E(h.Steps[0])}</td><td>{E(h.Steps[1])}</td></tr>");
            sb.Append("</table>");

            sb.Append("<h2>Facilitator menu (wall clock)</h2><p>Pause / resume · add 5 minutes · skip the current step (two clicks) · restart (two clicks) · show answers (two clicks) · sound on/off · speaker layout · speaker test · turn sound 15° · direction test · music, room and effects levels · pointer ring on/off · back to launcher (two clicks).</p>");

            sb.Append("<h2>Debrief: what you practised</h2><ul>");
            foreach (var p in LockdownData.Practised) sb.Append($"<li>{E(p)}</li>");
            sb.Append("</ul><h2>Questions to ask</h2><ol>");
            foreach (var q in LockdownData.Debrief) sb.Append($"<li>{E(q)}</li>");
            sb.Append("</ol><p style=\"color:#777;font-size:8.5pt\">Generated from the game's data by Igloo &gt; Lockdown &gt; Write printables. Don't edit by hand.</p></body></html>");

            Directory.CreateDirectory(Path.GetDirectoryName(HtmlPath)!);
            File.WriteAllText(HtmlPath, sb.ToString(), new UTF8Encoding(false));
            Debug.Log("Wrote " + HtmlPath);
        }

        struct Place { public float bearing; public string label; }

        /// <summary>Bearings and labels straight from the click targets in the built scene.</summary>
        static Place[] PlacesFromScene()
        {
            var prev = EditorSceneManager.GetActiveScene().path;
            var scene = EditorSceneManager.OpenScene(LockdownSceneBuilder.ScenePath, OpenSceneMode.Additive);
            var eye = new Vector3(0, 1.6f, 0);
            var list = UnityEngine.Object.FindObjectsByType<LockdownObject>()
                .Select(o =>
                {
                    var col = o.GetComponent<Collider>();
                    var c = col != null ? col.bounds.center : o.transform.position;
                    var lab = o.GetComponent<IglooClickable>()?.hoverLabel ?? o.id;
                    if (o.id == "clock") lab += " — facilitator menu";
                    return new Place { bearing = Mathf.Round(IglooMath.Bearing(c - eye)), label = lab };
                })
                .OrderBy(p => p.bearing).ToArray();
            EditorSceneManager.CloseScene(scene, true);
            return list;
        }

        static string MapSvg(Place[] places)
        {
            var sb = new StringBuilder("<svg viewBox=\"-210 -210 420 420\" width=\"330\" height=\"330\">");
            sb.Append("<circle r=\"170\" fill=\"#f4f6f9\" stroke=\"#1d2b55\" stroke-width=\"3\"/><circle r=\"6\" fill=\"#1d2b55\"/>");
            sb.Append("<text y=\"-180\" text-anchor=\"middle\" font-size=\"13\" font-weight=\"700\" fill=\"#b3171c\">0° FRONT (door)</text>");
            sb.Append("<text y=\"24\" text-anchor=\"middle\" font-size=\"10\" fill=\"#555\">you are here</text>");
            int i = 0;
            foreach (var p in places)
            {
                float r = p.bearing * Mathf.Deg2Rad;
                float x = Mathf.Sin(r) * 170, y = -Mathf.Cos(r) * 170;
                float lr = 132 - (i % 3) * 24;
                float lx = Mathf.Sin(r) * lr, ly = -Mathf.Cos(r) * lr;
                sb.Append($"<circle cx=\"{x:0}\" cy=\"{y:0}\" r=\"6\" fill=\"#b3171c\"/>");
                sb.Append($"<text x=\"{lx:0}\" y=\"{ly + 4:0}\" text-anchor=\"middle\" font-size=\"9.5\" fill=\"#1b1f24\">{WebUtility.HtmlEncode(Short(p.label))}</text>");
                i++;
            }
            return sb.Append("</svg>").ToString();
        }

        static string Short(string label)
        {
            int k = label.IndexOf(" (", StringComparison.Ordinal);
            if (k > 0) label = label.Substring(0, k);
            k = label.IndexOf(" —", StringComparison.Ordinal);
            return k > 0 ? label.Substring(0, k) : label;
        }
    }
}

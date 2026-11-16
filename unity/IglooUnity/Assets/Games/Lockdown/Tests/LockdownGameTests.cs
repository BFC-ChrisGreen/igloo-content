using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;

namespace Igloo.Lockdown.Tests
{
    public class LockdownGameTests
    {
        static LockdownGame Started()
        {
            var g = new LockdownGame();
            g.Start();
            return g;
        }

        static void Run(LockdownGame g, float seconds, float step = 0.1f)
        {
            for (float t = 0; t < seconds; t += step) g.Tick(step);
        }

        // ---------------------------------------------------------------- answers agree with each other

        [Test]
        public void CipherDecodesToSeven()
        {
            Assert.AreEqual(LockdownData.CipherAnswer, LockdownGame.CipherState.Decrypt(LockdownData.Cipher, LockdownData.CipherKey));
        }

        [Test]
        public void CodeIsInboxPcCipherDigits()
        {
            Assert.AreEqual("487", LockdownData.Code);
            Assert.AreEqual("4", LockdownData.ReplyEmail().Big);
        }

        [Test]
        public void InfectedMachineIsInRegisterAndBeaconsInLog()
        {
            var row = LockdownData.Assets.Single(a => a[0] == LockdownData.Infected);
            Assert.AreEqual(LockdownData.InfectedIp, row[1]);
            var beacons = LockdownData.Log.Where(r => r[1] == LockdownData.InfectedIp && r[2] == LockdownData.C2 && r[3] == "4444").ToList();
            Assert.GreaterOrEqual(beacons.Count, 4, "the infected IP should phone home repeatedly");
            // Every 30 seconds
            var secs = beacons.Select(r => r[0].Split(':')).Select(p => int.Parse(p[1]) * 60 + int.Parse(p[2])).ToList();
            for (int i = 1; i < secs.Count; i++) Assert.AreEqual(30, secs[i] - secs[i - 1]);
            // No other internal host talks to the C2
            Assert.IsTrue(LockdownData.Log.Where(r => r[2] == LockdownData.C2).All(r => r[1] == LockdownData.InfectedIp));
        }

        [Test]
        public void EveryVoiceLineHasText()
        {
            foreach (var v in LockdownData.Voices) Assert.IsNotEmpty(v[2], v[0]);
            Assert.AreEqual(9, LockdownData.Voices.Length);
        }

        // ---------------------------------------------------------------- timer

        [Test]
        public void TimerOnlyRunsAfterStartAndNotWhenPaused()
        {
            var g = new LockdownGame();
            Run(g, 5);
            Assert.AreEqual(900f, g.Left, 0.01f);
            g.Start();
            Run(g, 10);
            Assert.AreEqual(890f, g.Left, 0.2f);
            g.Paused = true;
            Run(g, 10);
            Assert.AreEqual(890f, g.Left, 0.2f);
        }

        [Test]
        public void RunningOutLoses()
        {
            var g = Started();
            bool lost = false;
            g.OnLose += () => lost = true;
            Run(g, 901, 1f);
            Assert.IsTrue(lost);
            Assert.IsTrue(g.Over);
            Assert.IsFalse(g.Won);
        }

        // ---------------------------------------------------------------- inbox

        [Test]
        public void ReportingBothPhishesSolvesInboxAndReplyArrivesLater()
        {
            var g = Started();
            var phish = g.Inbox.Emails.Where(e => e.Phish).ToList();
            Assert.AreEqual(2, phish.Count);
            Assert.AreEqual(LockdownGame.InboxState.ReportResult.Reported, g.Inbox.Report(phish[0]));
            Assert.AreEqual(LockdownGame.InboxState.ReportResult.LastOne, g.Inbox.Report(phish[1]));
            Assert.IsTrue(g.InboxSolved);
            Assert.IsFalse(g.Inbox.ReplyArrived);
            Run(g, 1.5f);
            Assert.IsTrue(g.Inbox.ReplyArrived);
            Assert.IsTrue(g.Inbox.Emails[0].Reply);
            Assert.AreEqual(0, g.Penalties);
        }

        [Test]
        public void ReportingGenuineEmailCosts30()
        {
            var g = Started();
            var genuine = g.Inbox.Emails.First(e => !e.Phish);
            Assert.AreEqual(LockdownGame.InboxState.ReportResult.Genuine, g.Inbox.Report(genuine));
            Assert.AreEqual(30, g.Penalties);
            Assert.IsFalse(g.Inbox.Reported.Contains(genuine));
        }

        [Test]
        public void PhishingLinkCosts30GenuineLinkFree()
        {
            var g = Started();
            Assert.IsTrue(g.Inbox.ClickLink(g.Inbox.Emails.First(e => e.Phish && e.LinkUrl != null)));
            Assert.IsFalse(g.Inbox.ClickLink(g.Inbox.Emails.First(e => !e.Phish && e.LinkUrl != null)));
            Assert.AreEqual(30, g.Penalties);
        }

        // ---------------------------------------------------------------- password

        [TestCase("biscuit2019", true)]
        [TestCase("Biscuit 2019", true)]
        [TestCase(" BISCUIT2019 ", true)]
        [TestCase("biscuit2024", false)]
        [TestCase("biscuit", false)]
        public void PasswordIgnoresCaseAndSpaces(string typed, bool ok)
        {
            Assert.AreEqual(ok, LockdownGame.PasswordState.Matches(typed));
        }

        [Test]
        public void ThreeWrongPasswordsLockFor15Seconds()
        {
            var g = Started();
            for (int i = 0; i < 3; i++)
            {
                g.Pc.Type('x');
                var r = g.Pc.Submit();
                Assert.AreEqual(i < 2 ? LockdownGame.PasswordState.Result.Wrong : LockdownGame.PasswordState.Result.LockedOut, r);
            }
            Assert.IsTrue(g.Pc.LockedOut);
            g.Pc.Type('b');
            Assert.AreEqual("", g.Pc.Typed, "typing is ignored while locked out");
            Run(g, 15.2f);
            Assert.IsFalse(g.Pc.LockedOut);
            foreach (var c in "biscuit2019") g.Pc.Type(c);
            Assert.AreEqual(LockdownGame.PasswordState.Result.Unlocked, g.Pc.Submit());
            Assert.IsTrue(g.PcSolved);
        }

        // ---------------------------------------------------------------- cipher

        [Test]
        public void WheelAtKey3DecodesVHYHQ()
        {
            var c = new LockdownGame.CipherState();
            c.SetShift(3);
            foreach (var ch in LockdownData.Cipher) c.DecodeLetter(ch);
            Assert.AreEqual("VHYHQ", c.Coded);
            Assert.AreEqual("SEVEN", c.Plain);
        }

        [Test]
        public void ShiftWraps()
        {
            var c = new LockdownGame.CipherState();
            c.SetShift(-1);
            Assert.AreEqual(25, c.Shift);
            c.SetShift(27);
            Assert.AreEqual(1, c.Shift);
        }

        // ---------------------------------------------------------------- keypad

        [Test]
        public void WrongCodeCosts30AndResets()
        {
            var g = Started();
            foreach (var k in new[] { "1", "2", "3" }) g.Keypad.Press(k);
            Assert.AreEqual(LockdownGame.KeypadState.Result.Denied, g.Keypad.Press("OK"));
            Assert.AreEqual(30, g.Penalties);
            Assert.AreEqual("bad", g.Keypad.State);
            Run(g, 2.6f);
            Assert.AreEqual("", g.Keypad.State);
            Assert.IsFalse(g.DoorOpen);
        }

        [Test]
        public void ShortCodeIsNotPenalised()
        {
            var g = Started();
            g.Keypad.Press("4");
            Assert.AreEqual(LockdownGame.KeypadState.Result.TooShort, g.Keypad.Press("OK"));
            Assert.AreEqual(0, g.Penalties);
        }

        [Test]
        public void RightCodeOpensDoor()
        {
            var g = Started();
            bool door = false;
            g.OnDoor += () => door = true;
            foreach (var k in new[] { "4", "8", "7" }) g.Keypad.Press(k);
            Assert.AreEqual(LockdownGame.KeypadState.Result.Granted, g.Keypad.Press("OK"));
            Assert.IsTrue(door && g.DoorOpen);
        }

        // ---------------------------------------------------------------- USB and kill switch

        [Test]
        public void UsbChoicesAreOneShot()
        {
            var g = Started();
            Assert.IsTrue(g.ChooseUsb(UsbChoice.Handed));
            Assert.AreEqual(930f, g.Left, 0.01f);
            Assert.IsFalse(g.ChooseUsb(UsbChoice.Plugged));
            Assert.AreEqual(0, g.Penalties);

            var g2 = Started();
            g2.ChooseUsb(UsbChoice.Plugged);
            Assert.AreEqual(60, g2.Penalties);
        }

        [Test]
        public void WrongMachineCosts60RightMachineWinsAfterDelay()
        {
            var g = Started();
            bool won = false;
            g.OnWin += () => won = true;
            Assert.AreEqual(LockdownGame.KillState.Result.Wrong, g.Kill.Isolate("SAM-PC"));
            Assert.AreEqual(60, g.Penalties);
            Assert.AreEqual(LockdownGame.KillState.Result.Ignored, g.Kill.Isolate("SAM-PC"));
            Assert.AreEqual(LockdownGame.KillState.Result.Isolated, g.Kill.Isolate(LockdownData.Infected));
            Assert.IsFalse(won);
            Run(g, 1.3f);
            Assert.IsTrue(won && g.Won && g.Over);
        }

        // ---------------------------------------------------------------- hints and story

        [Test]
        public void SecondHintNeedsFirst()
        {
            var g = Started();
            Assert.IsFalse(g.ShowHint("pc", 1));
            Assert.IsTrue(g.ShowHint("pc", 0));
            Assert.IsTrue(g.ShowHint("pc", 1));
            Assert.AreEqual(2, g.HintsUsed.Count);
        }

        [Test]
        public void StoryBeatsFireOnceInOrder()
        {
            var g = Started();
            var beats = new List<string>();
            g.OnStory += beats.Add;
            Run(g, 900, 0.5f);
            CollectionAssert.AreEqual(new[] { "evil1", "alex2", "pa_warn", "evil2" }, beats);
        }

        [Test]
        public void Alex2SkippedIfDoorAlreadyOpen()
        {
            var g = Started();
            var beats = new List<string>();
            g.OnStory += beats.Add;
            foreach (var k in new[] { "4", "8", "7", "OK" }) g.Keypad.Press(k);
            Run(g, 500, 0.5f);
            CollectionAssert.DoesNotContain(beats, "alex2");
        }

        [Test]
        public void SkipWalksThroughToAWin()
        {
            var g = Started();
            int guard = 0;
            while (g.NextStep() != null && guard++ < 10) g.SkipStep();
            Run(g, 1.5f);
            Assert.IsTrue(g.Won);
            Assert.IsTrue(g.Inbox.ReplyArrived);
        }
    }
}

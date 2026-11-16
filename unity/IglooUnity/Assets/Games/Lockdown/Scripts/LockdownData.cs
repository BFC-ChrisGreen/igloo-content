namespace Igloo.Lockdown
{
    /// <summary>
    /// All of Lockdown's content: the same story, answers, emails, log and hints as web/games/lockdown.
    /// Printables and the facilitator answers are built from this, so they never disagree with the game.
    /// </summary>
    public static class LockdownData
    {
        public const int Minutes = 15;
        public static readonly string Code = "487";
        public const string Cipher = "VHYHQ";
        public const int CipherKey = 3;
        public const string CipherAnswer = "SEVEN";
        public const string Password = "biscuit2019";
        public const string Infected = "RECEPTION-PC";
        public const string InfectedIp = "10.0.4.23";
        public const string C2 = "185.220.101.47";

        public const int WrongCodePenalty = 30;
        public const int PhishLinkPenalty = 30;
        public const int WrongReportPenalty = 30;
        public const int UsbPlugPenalty = 60;
        public const int UsbHandBonus = 30;
        public const int WrongIsolatePenalty = 60;
        public const int AddTimeSeconds = 300;

        // Story timeline (seconds). The rules and the printed facilitator sheet both read these.
        public const float Evil1AfterSeconds = 150f;
        public const float Alex2AtFraction = 0.5f;
        public const float PaWarnSecondsLeft = 300f;
        public const float Evil2SecondsLeft = 120f;

        /// <summary>Story beats for the facilitator sheet: when, who, which line.</summary>
        public static readonly string[][] Timeline =
        {
            new[] { "START pressed", "Building PA", "pa_start" },
            new[] { "After the PA", "Desk phone rings until answered; Alex's voicemail is waiting", "alex1" },
            new[] { "2:30 played", "Unknown voice, from the server rack", "evil1" },
            new[] { "Half time, door still shut", "Phone rings again: Alex's second message", "alex2" },
            new[] { "5:00 left", "Building PA warning", "pa_warn" },
            new[] { "Door opens", "Unknown voice, from the rack; kill switch opens", "evil_door" },
            new[] { "2:00 left, not won", "Unknown voice", "evil2" },
            new[] { "Win", "Building PA: attack contained", "pa_win" },
            new[] { "Time runs out", "Unknown voice; every screen shows the ransom note", "evil_lose" },
        };

        public static readonly string[] Debrief =
        {
            "Which red flags gave the two phishing emails away? Which genuine email looked suspicious at first, and why was it fine?",
            "Sam's password was a pet and a year. How could Sam make one that is easy to remember but hard to guess?",
            "Why is a Caesar cipher so easy to break? What makes real encryption different?",
            "What should you do with a USB stick you find? Why do attackers leave them lying around?",
            "How did you work out which machine was infected? Why isolate it from the network rather than switch it off?",
        };

        public sealed class Email
        {
            public string Name, Address, Time, Subject, Body, LinkText, LinkUrl, Flags, Big;
            public bool Phish, Reply;
        }

        public static Email[] Emails() => new[]
        {
            new Email
            {
                Name = "IT Service Desk", Address = "servicedesk@northgate-tech.co.uk", Time = "08:02",
                Subject = "Planned maintenance tonight, 10pm",
                Body = "Hi all,\nThe file server will be offline between 10pm and midnight tonight while we install updates. You don't need to do anything.\nThanks,\nIT Service Desk",
                LinkText = "Check the IT status page", LinkUrl = "https://status.northgate-tech.co.uk",
            },
            new Email
            {
                Name = "Microsoft 365", Address = "no-reply@micros0ft-secure-login.com", Time = "08:41",
                Subject = "URGENT: Your password expires in 1 hour",
                Body = "Dear user,\nYour Microsoft 365 password will expire in 1 hour. To avoid losing access to your mailbox and files, verify your account immediately.\nFailure to verify will result in permanent account suspension.\nMicrosoft Security Team",
                LinkText = "Verify my account now", LinkUrl = "https://micros0ft-secure-login.com/verify?u=alex.morgan",
                Phish = true,
                Flags = "Red flags: the sender is micros0ft (with a zero), it creates panic, and the link goes to a fake site.",
            },
            new Email
            {
                Name = "Priya Shah (HR)", Address = "p.shah@northgate-tech.co.uk", Time = "09:03",
                Subject = "Team lunch on Friday",
                Body = "Hi team,\nWe're booking a table at The Crown for Friday at 12:30. Let me know by Wednesday if you can make it, and any dietary needs.\nThanks!\nPriya",
            },
            new Email
            {
                Name = "Dan Hughes", Address = "dan.hughes.ceo@gmail.com", Time = "09:07",
                Subject = "Quick favour - are you at your desk?",
                Body = "Alex,\nI'm stuck in meetings all day. I need you to buy 5 x £100 gift cards for a client today. Keep this between us for now, it's a surprise.\nScratch off the codes and email them straight back to me.\nDan\n\nSent from my phone",
                Phish = true,
                Flags = "Red flags: the boss is using a Gmail address, it asks for gift cards, and it says to keep it secret.",
            },
            new Email
            {
                Name = "Facilities", Address = "facilities@northgate-tech.co.uk", Time = "09:12",
                Subject = "Fire alarm test - Wednesday 11am",
                Body = "Morning all,\nThe weekly fire alarm test will take place on Wednesday at 11am. There is no need to leave the building.\nFacilities Team",
            },
        };

        public static Email ReplyEmail() => new Email
        {
            Name = "IT Security Team", Address = "security@northgate-tech.co.uk", Time = "09:15",
            Subject = "Thanks for reporting — door code digit 1",
            Body = "Well spotted, Alex!\nBoth emails you reported were phishing attacks, and we've blocked the senders. Because you clearly know your stuff, here is the first digit of the server room door code:",
            Big = Code.Substring(0, 1), Reply = true,
        };

        public static readonly string[][] Assets =
        {
            new[] { "ALEX-PC", "10.0.4.11", "Alex Morgan (IT)" },
            new[] { "SAM-PC", "10.0.4.12", "Sam Patel (IT)" },
            new[] { "FILE-SERVER", "10.0.4.5", "Server room" },
            new[] { "RECEPTION-PC", "10.0.4.23", "Lee Turner (Reception)" },
            new[] { "PRINTER-01", "10.0.4.40", "Main office" },
            new[] { "CCTV-NVR", "10.0.4.60", "Server room" },
            new[] { "HR-LAPTOP", "10.0.4.31", "Priya Shah (HR)" },
        };

        /// <summary>Firewall log: time, source, destination, port, action. Copied exactly from the web game.</summary>
        public static readonly string[][] Log =
        {
            new[] { "09:10:02", "10.0.4.11", "13.107.42.14", "443", "ALLOW" }, new[] { "09:10:05", "10.0.4.23", C2, "4444", "ALLOW" },
            new[] { "09:10:09", "10.0.4.12", "10.0.4.5", "445", "ALLOW" }, new[] { "09:10:17", "10.0.4.40", "10.0.4.5", "445", "ALLOW" },
            new[] { "09:10:21", "10.0.4.31", "142.250.180.14", "443", "ALLOW" }, new[] { "09:10:35", "10.0.4.23", C2, "4444", "ALLOW" },
            new[] { "09:10:41", "10.0.4.12", "10.0.4.1", "53", "ALLOW" }, new[] { "09:10:52", "10.0.4.60", "10.0.4.5", "554", "ALLOW" },
            new[] { "09:11:05", "10.0.4.23", C2, "4444", "ALLOW" }, new[] { "09:11:12", "10.0.4.11", "52.97.146.2", "443", "ALLOW" },
            new[] { "09:11:20", "203.0.113.9", "10.0.4.5", "3389", "BLOCK" }, new[] { "09:11:35", "10.0.4.23", C2, "4444", "ALLOW" },
            new[] { "09:11:48", "10.0.4.31", "10.0.4.5", "445", "ALLOW" }, new[] { "09:12:05", "10.0.4.23", C2, "4444", "ALLOW" },
        };

        public sealed class Hint
        {
            public string Id, Name;
            public string[] Steps;
        }

        public static readonly Hint[] Hints =
        {
            new Hint { Id = "inbox", Name = "Alex's inbox", Steps = new[]
            {
                "Check who each email is really from — look at the address, not just the name. Point at links to see where they go.",
                "Two emails are fakes: one pretending to be Microsoft and one pretending to be the boss. Open each and press Report phishing.",
            } },
            new Hint { Id = "pc", Name = "Sam's PC", Steps = new[]
            {
                "The password hint mentions a best friend and a start date. Look around Sam's desk and the wall above it.",
                "Best friend: the dog in the photo. Start year: the certificate. Type the name then the year.",
            } },
            new Hint { Id = "wb", Name = "Whiteboard code", Steps = new[]
            {
                "The 3rd digit is in a Caesar cipher (Julius Caesar). Use the cipher wheel on Alex's desk.",
                "Set the key to 3, then click V, H, Y, H, Q on the amber INNER ring. The answer is a number word.",
            } },
            new Hint { Id = "door", Name = "The door", Steps = new[]
            {
                "Three digits, in order: inbox = 1st, Sam's PC = 2nd, whiteboard = 3rd.",
                "Wrong codes cost 30 seconds, so get all three first.",
            } },
            new Hint { Id = "usb", Name = "Anything left lying around?", Steps = new[]
            {
                "Check the windowsill. Before you do anything with what you find, read the notice board.",
                "Never plug in a USB stick you found. Hand it in to IT Security.",
            } },
            new Hint { Id = "kill", Name = "The kill switch", Steps = new[]
            {
                "The attack monitor on the server rack shows the firewall log. One internal IP keeps contacting the same outside address every 30 seconds.",
                "It's 10.0.4.23. The asset register on the notice board says which machine that is.",
            } },
        };

        public const string PasswordHint = "Hint: my best friend + the year I started here";

        public static readonly string[] Practised =
        {
            "Phishing: check the real sender, point at links before clicking, be wary of urgency and secrecy.",
            "Passwords: never base them on facts people can find out, like pets and dates.",
            "Encryption: a Caesar cipher is easy to break; real encryption uses keys far too big to guess.",
            "Baiting: never plug in a USB stick you found.",
            "Incident response: use logs to find the infected machine, then isolate it fast.",
        };

        public static readonly string[][] Answers =
        {
            new[] { "Inbox", "Report the Microsoft 365 and Dan Hughes emails → digit 4" },
            new[] { "Sam's PC", "Password biscuit2019 → digit 8" },
            new[] { "Whiteboard", "VHYHQ, key 3 → SEVEN → digit 7" },
            new[] { "Door", "Code 487" },
            new[] { "USB", "Hand it in (+30s); plugging it in costs 60s" },
            new[] { "Kill switch", "10.0.4.23 beacons to " + C2 + " → RECEPTION-PC" },
        };

        public const string TvHeadline = "Ransomware attack hits UK firms";
        public const string TvStory = "Businesses across the UK are dealing with a wave of ransomware this morning.\n\nThe National Cyber Security Centre says the first job is to cut infected computers off the network. \"Infected machines usually phone home to the criminals' servers at regular intervals — you can often spot them in your firewall logs,\" a spokesperson said.\n\nVictims are urged not to pay the ransom.";
        public const string TvTicker = "EXPERTS: ISOLATE INFECTED MACHINES FROM THE NETWORK IMMEDIATELY  ·  DO NOT PAY THE RANSOM  ·  INFECTED PCS OFTEN \"PHONE HOME\" TO ATTACKERS EVERY FEW SECONDS  ·  REPORT ATTACKS TO THE NCSC  ·  ";

        // Voice lines: ids match Audio/Voices/<id>.mp3. Text copied from web voices.js.
        public static readonly string[][] Voices =
        {
            new[] { "alex1", "Alex (voicemail)", "Hi, it's Alex. I'm stuck on a train and I've just seen the alert. We've got ransomware! Someone needs to get into the server room and use the kill switch to cut the infected machine off the network. The door code is split three ways. IT Security will send the first digit once the phishing in my inbox is dealt with. Sam has the second digit on their PC. And the third is on the whiteboard, encrypted the usual way. Oh, and don't plug in anything you find lying around. Good luck!" },
            new[] { "alex2", "Alex (phone)", "It's Alex again. I can see the encryption spreading on my phone. Remember, the door code is three digits. One from IT Security, one from Sam's computer, and one from the whiteboard. Please hurry!" },
            new[] { "pa_start", "Building announcement", "Attention all staff. A cyber attack is in progress, and the building network is in lockdown. Please do not switch off any computers. IT staff, report to the server room immediately." },
            new[] { "pa_warn", "Building announcement", "Warning. File encryption has been detected on most company servers. Five minutes until total shutdown." },
            new[] { "pa_win", "Building announcement", "Attention all staff. The cyber attack has been contained, and the lockdown is over. Thank you, everyone." },
            new[] { "evil1", "Unknown voice", "Hello, Northgate. Your network belongs to us now. Soon, every file you own will be encrypted. Tick, tock." },
            new[] { "evil_door", "Unknown voice", "Clever. You found the door code. But which machine is mine?" },
            new[] { "evil2", "Unknown voice", "Two minutes left. You will never find me in time." },
            new[] { "evil_lose", "Unknown voice", "Encryption complete. Your files are ours now. Check your screens for payment instructions." },
        };

        public static string VoiceText(string id)
        {
            foreach (var v in Voices) if (v[0] == id) return v[2];
            return "";
        }

        public static string VoiceWho(string id)
        {
            foreach (var v in Voices) if (v[0] == id) return v[1];
            return "";
        }
    }
}

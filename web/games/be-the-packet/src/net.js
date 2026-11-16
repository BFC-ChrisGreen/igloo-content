// Be the Packet: the network, its addresses, the device outputs, and every question with its explanations.
import { rng } from './util.js';

const pad2 = (n) => n.toString(16).padStart(2, '0');
export const macColon = (m) => m.map(pad2).join(':');
export const macWin = (m) => m.map(pad2).join('-').toUpperCase();
export const macCisco = (m) => `${pad2(m[0])}${pad2(m[1])}.${pad2(m[2])}${pad2(m[3])}.${pad2(m[4])}${pad2(m[5])}`;
export const macFmt = (m, f) => (!m ? '?' : f === 'win' ? macWin(m) : f === 'cisco' ? macCisco(m) : macColon(m));

export const STATIONS = [
  { id: 'laptop', title: "Sam's laptop", sub: 'build the packet', mac: 'win', voice: 'n_laptop' },
  { id: 'switch', title: 'LIB-SW1', sub: '24-port access switch', mac: 'cisco', voice: 'n_switch' },
  { id: 'router', title: 'CAMPUS-R1', sub: 'branch router', mac: 'cisco', voice: 'n_router' },
  { id: 'edge', title: 'EDGE-R1', sub: 'edge router: access list and NAT', mac: 'cisco', voice: 'n_edge' },
  { id: 'internet', title: 'The internet', sub: 'eight routers between you and the server', mac: 'colon', voice: 'n_internet' },
  { id: 'server', title: 'portal.northgate.ac.uk', sub: 'web server', mac: 'colon', voice: 'n_server' },
];

export function makeNet(seed) {
  const R = rng(seed);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const byte = () => Math.floor(R() * 256);
  const mac = (oui) => [...(oui || [byte() & 0xfe, byte(), byte()]), byte(), byte(), byte()];
  const ouiA = [0x00, 0xa3, 0x8e], ouiB = [0x3c, 0x22, 0xfb], ouiC = [0x00, 0x1b, 0x78];
  const host = 30 + Math.floor(R() * 180);
  const N = { seed };
  N.laptop = { name: 'LIB-PC-' + (100 + Math.floor(R() * 800)), ip: `10.20.4.${host}`, mask: '255.255.255.0', gw: '10.20.4.1', dns: '10.20.0.53', mac: mac(ouiB) };
  N.printer = { ip: '10.20.4.12', mac: mac(ouiC) };
  N.gwMac = mac(ouiA); // CAMPUS-R1 Gi0/0/0
  N.r1Out = mac(ouiA); // CAMPUS-R1 Gi0/0/1
  N.r1Core = mac(ouiA); N.r1Vpn = mac(ouiA);
  N.edgeIn = mac(ouiA); N.coreMac = mac(ouiA); N.vpnMac = mac();
  N.edgeOut = mac(ouiA); N.ispMac = mac(); N.lastHop = mac([0x24, 0x47, 0x60]);
  N.server = { name: 'portal.northgate.ac.uk', ip: `203.0.113.${10 + Math.floor(R() * 100)}`, mac: mac([0x52, 0x54, 0x00]) };
  N.www = `203.0.113.${N.server.ip.endsWith('.10') ? 11 : 10}`;
  N.sport = 49152 + Math.floor(R() * 15000);
  N.public = '198.51.100.7';
  const nb = 1024 + Math.floor(R() * 20) * 4;
  N.natTaken = [N.sport, nb, nb + 1, nb + 2];
  N.natPort = nb + 3;
  // switch
  N.sw = { name: 'LIB-SW1' };
  const fa = Array.from({ length: 24 }, (_, i) => `Fa0/${i + 1}`);
  N.sw.ports = [...fa, 'Gi0/1', 'Gi0/2'];
  N.sw.lapPort = `Fa0/${2 + Math.floor(R() * 16)}`;
  N.sw.gwPort = pick(['Gi0/1', 'Gi0/2', 'Fa0/23', 'Fa0/24']);
  const used = new Set([N.sw.lapPort, N.sw.gwPort]);
  const freePort = () => { let p; do p = pick(fa); while (used.has(p)); used.add(p); return p; };
  N.sw.table = [
    { vlan: 10, mac: N.gwMac, port: N.sw.gwPort, who: 'the router (default gateway)' },
    { vlan: 10, mac: N.printer.mac, port: freePort(), who: 'the library printer' },
  ];
  // look-alikes: same manufacturer prefix as the router, different devices
  for (let i = 0; i < 3; i++) N.sw.table.push({ vlan: 10, mac: [...N.gwMac.slice(0, 4), byte(), byte()], port: freePort(), who: 'another device with the same manufacturer prefix' });
  for (let i = 0; i < 4; i++) N.sw.table.push({ vlan: 10, mac: mac(pick([ouiB, ouiC, null])), port: freePort(), who: 'another library computer' });
  N.sw.table.sort((a, b) => macCisco(a.mac).localeCompare(macCisco(b.mac)));
  // router
  N.r1 = {
    name: 'CAMPUS-R1',
    ifs: [
      { id: 'Gi0/0/0', ip: '10.20.4.1/24', mac: N.gwMac, to: 'the library network (where you came in)' },
      { id: 'Gi0/0/1', ip: '10.255.0.1/30', mac: N.r1Out, to: 'EDGE-R1, the way out to the internet' },
      { id: 'Gi0/1/0', ip: '10.20.255.1/30', mac: N.r1Core, to: 'the campus core (10.20.0.0/16)' },
      { id: 'Gi0/1/1', ip: '172.16.9.1/30', mac: N.r1Vpn, to: 'the research partner link (203.0.113.128/25)' },
    ],
  };
  N.ttl = { laptop: 64, r1: 63, edge: 62, server: 54 };
  return N;
}

// ---------------------------------------------------------------- device outputs (the reference screens around the room)
export function screens(N) {
  const L = N.laptop;
  const pad = (s, n) => String(s).padEnd(n);
  return {
    browser: { title: 'Browser', kind: 'browser' },
    ipconfig: {
      title: 'Command Prompt', lines: ['C:\\> ipconfig /all', '', 'Ethernet adapter Ethernet:', '', `   Host Name . . . . . . . . : ${L.name}`, `   Physical Address. . . . . : ${macWin(L.mac)}`, `   IPv4 Address. . . . . . . : ${L.ip}`, `   Subnet Mask . . . . . . . : ${L.mask}`, `   Default Gateway . . . . . : ${L.gw}`, `   DNS Servers . . . . . . . : ${L.dns}`],
    },
    arp: {
      title: 'Command Prompt', lines: ['C:\\> arp -a', '', `Interface: ${L.ip} --- 0x7`, '  Internet Address      Physical Address      Type', `  ${pad(L.gw, 22)}${pad(macWin(N.gwMac).toLowerCase(), 22)}dynamic`, `  ${pad(N.printer.ip, 22)}${pad(macWin(N.printer.mac).toLowerCase(), 22)}dynamic`, `  ${pad('10.20.4.255', 22)}${pad('ff-ff-ff-ff-ff-ff', 22)}static`],
    },
    nslookup: {
      title: 'Command Prompt', dns: true,
      before: ['C:\\> nslookup www.northgate.ac.uk', 'Server:  dns1.northgate.ac.uk', `Address:  ${L.dns}`, '', 'Name:    www.northgate.ac.uk', `Address:  ${N.www}`, ''],
      after: ['C:\\> nslookup portal.northgate.ac.uk', 'Server:  dns1.northgate.ac.uk', `Address:  ${L.dns}`, '', 'Non-authoritative answer:', 'Name:    portal.northgate.ac.uk', `Address:  ${N.server.ip}`],
    },
    mactable: {
      title: 'LIB-SW1 console', lines: ['LIB-SW1# show mac address-table', '          Mac Address Table', '-------------------------------------------', 'Vlan    Mac Address       Type        Ports', '----    -----------       --------    -----',
        ...N.sw.table.map((e) => `  ${pad(e.vlan, 6)}${pad(macCisco(e.mac), 18)}${pad('DYNAMIC', 12)}${e.port}`)],
    },
    route: {
      title: 'CAMPUS-R1 console', lines: ['CAMPUS-R1# show ip route', 'Codes: C - connected, L - local, S - static,', '       * - candidate default', 'Gateway of last resort is 10.255.0.2 to network 0.0.0.0', '',
        'S*    0.0.0.0/0 [1/0] via 10.255.0.2', 'S     10.20.0.0/16 [1/0] via 10.20.255.2', 'C     10.20.4.0/24 is directly connected, GigabitEthernet0/0/0', 'L     10.20.4.1/32 is directly connected, GigabitEthernet0/0/0', 'C     10.20.255.0/30 is directly connected, GigabitEthernet0/1/0', 'C     10.255.0.0/30 is directly connected, GigabitEthernet0/0/1', 'C     172.16.9.0/30 is directly connected, GigabitEthernet0/1/1', 'S     203.0.113.128/25 [1/0] via 172.16.9.2'],
    },
    rarp: {
      title: 'CAMPUS-R1 console', lines: ['CAMPUS-R1# show arp', 'Protocol  Address          Age  Hardware Addr   Interface',
        `Internet  ${pad(L.ip, 17)}${pad('2', 5)}${pad(macCisco(L.mac), 16)}Gi0/0/0`, `Internet  ${pad('10.20.4.1', 17)}${pad('-', 5)}${pad(macCisco(N.gwMac), 16)}Gi0/0/0`, `Internet  ${pad('10.20.255.2', 17)}${pad('14', 5)}${pad(macCisco(N.coreMac), 16)}Gi0/1/0`, `Internet  ${pad('10.255.0.1', 17)}${pad('-', 5)}${pad(macCisco(N.r1Out), 16)}Gi0/0/1`, `Internet  ${pad('10.255.0.2', 17)}${pad('6', 5)}${pad(macCisco(N.edgeIn), 16)}Gi0/0/1`, `Internet  ${pad('172.16.9.2', 17)}${pad('31', 5)}${pad(macCisco(N.vpnMac), 16)}Gi0/1/1`],
    },
    rifs: {
      title: 'CAMPUS-R1 console', lines: ['CAMPUS-R1# show ip interface brief', 'Interface          IP-Address     Status  Protocol', ...N.r1.ifs.map((f) => `${pad('Gi' + f.id.slice(2), 19)}${pad(f.ip.split('/')[0], 15)}${pad('up', 8)}up`), '', 'CAMPUS-R1# show interfaces | include address is', ...N.r1.ifs.map((f) => `${pad(f.id, 9)} address is ${macCisco(f.mac)}`)],
    },
    acl: {
      title: 'EDGE-R1 console', lines: ['EDGE-R1# show access-lists', 'Extended IP access list LIBRARY-OUT', '    10 deny tcp any any eq telnet', '    20 deny ip 10.20.4.0 0.0.0.255 192.0.2.0 0.0.0.255', '    30 permit tcp 10.20.0.0 0.0.255.255 any eq 443', '    40 deny ip 10.20.4.0 0.0.0.255 any', '', '  (wildcard 0.0.0.255 = "any number in the last octet")'],
    },
    nat: {
      title: 'EDGE-R1 console', lines: ['EDGE-R1# show ip nat translations', 'Pro  Inside global        Inside local',
        `tcp  ${pad(N.public + ':' + N.natTaken[0], 20)}10.20.6.88:${N.natTaken[0]}`, `tcp  ${pad(N.public + ':' + N.natTaken[1], 20)}10.20.9.14:52211`, `tcp  ${pad(N.public + ':' + N.natTaken[2], 20)}10.20.4.61:${N.natTaken[0] + 117}`, `tcp  ${pad(N.public + ':' + N.natTaken[3], 20)}10.20.2.40:61002`, '', 'EDGE-R1# show ip nat statistics | include Outside', 'Outside interfaces: GigabitEthernet0/0/1  (' + N.public + ')'],
    },
    traceroute: { title: 'traceroute', kind: 'trace' },
    ss: {
      title: 'portal: terminal', lines: ['admin@portal:~$ sudo ss -tlnp', 'State   Local Address:Port   Process', 'LISTEN  0.0.0.0:22            users:(("sshd"))', 'LISTEN  0.0.0.0:80            users:(("nginx"))  # redirects to https', 'LISTEN  0.0.0.0:443           users:(("nginx"))', 'LISTEN  127.0.0.1:3306        users:(("mysqld"))', 'LISTEN  127.0.0.1:6379        users:(("redis-server"))'],
    },
  };
}
export const TRACE = (N) => ['traceroute to portal.northgate.ac.uk (' + N.server.ip + ')', ' 1  ' + N.public.replace(/\d+$/, '1') + '  isp-edge.linkline.net     3 ms', ' 2  core1.man.linkline.net               5 ms', ' 3  core3.ldn.linkline.net               9 ms', ' 4  ix-ldn.peering.net                  10 ms', ' 5  ae1.cr2.ldn.hostco.net              11 ms', ' 6  ae4.dc1.hostco.net                  13 ms', ' 7  agg2.rack14.hostco.net              14 ms', ' 8  fw.rack14.hostco.net                15 ms', ' 9  ' + N.server.ip + '  portal.northgate.ac.uk  16 ms'];

// ---------------------------------------------------------------- the questions
// kind: 'choice' (buttons), 'exit' (click something in the room), 'send' (a single go button)
export function questions(N) {
  const L = N.laptop, W = macWin, C = macCisco;
  const opt = (label, ok, why) => ({ label, ok, why });
  const shuffle = (a, s) => { const r = rng(N.seed + s); return a.map((v) => [r(), v]).sort((p, q) => p[0] - q[0]).map((p) => p[1]); };
  const Q = [];
  const q = (station, o) => Q.push({ station, ...o, options: o.options ? shuffle(o.options, Q.length * 7 + 3) : null });

  // ---- laptop
  q('laptop', { field: 'tcp.dst', look: 'browser', prompt: 'Sam typed https://portal.northgate.ac.uk/timetable. Which destination port does the request go to?', hint: 'Look at the address in the browser window.', set: { 'tcp.dst': 443 },
    why: 'https:// means HTTP protected by TLS encryption, and its well-known port is 443.',
    options: [opt('443', true), opt('80', false, '80 is plain, unencrypted HTTP. Sam\'s address starts with https://, so it\'s 443.'), opt('22', false, '22 is SSH, used for remote command-line logins.'), opt('53', false, '53 is DNS. You\'ll need DNS in a moment, but the web request itself goes to 443.')] });
  q('laptop', { field: 'tcp.src', prompt: 'Which source port does the laptop use for this conversation?', hint: 'Clients don\'t use a fixed, well-known port.', set: { 'tcp.src': N.sport },
    why: `The laptop picks a random high "ephemeral" port (49152 to 65535), here ${N.sport}, so the reply comes back to the right browser tab.`,
    options: [opt(String(N.sport), true), opt('443', false, '443 is the server\'s port. The client picks a random high port for its own end.'), opt('80', false, 'Port 80 belongs to web servers, not to the client.'), opt('1023', false, 'Ports below 1024 are well-known ports reserved for services. Clients use high, random ports.')] });
  q('laptop', { field: 'ip.src', look: 'ipconfig', prompt: 'Source IP address?', hint: 'ipconfig shows this laptop\'s own settings.', set: { 'ip.src': L.ip },
    why: `${L.ip} is the IPv4 address in ipconfig: this laptop's own address.`,
    options: [opt(L.ip, true), opt(L.gw, false, 'That\'s the default gateway, the router\'s address on this network.'), opt(L.dns, false, 'That\'s the DNS server.'), opt('127.0.0.1', false, '127.0.0.1 is loopback. It always means "this machine" and never leaves it.')] });
  q('laptop', { field: 'ip.dst', dns: true, look: 'nslookup', prompt: 'Destination IP address? The laptop only knows the name portal.northgate.ac.uk. Run nslookup on the DNS screen first.', hint: 'Click "Run nslookup" on the DNS screen, then read the answer.', set: { 'ip.dst': N.server.ip },
    why: `DNS turned the name into an address: portal.northgate.ac.uk is ${N.server.ip}.`,
    options: [opt(N.server.ip, true), opt(L.dns, false, 'That\'s the DNS server that answered the question, not the web server.'), opt(N.www, false, 'That\'s www.northgate.ac.uk, the public website. Sam wants the portal.'), opt(L.gw, false, 'That\'s the default gateway, the first router.')] });
  q('laptop', { field: 'eth.dst', look: 'arp', prompt: `Destination MAC address? Is ${N.server.ip} on the same network as this laptop?`, hint: 'Compare the IP address and subnet mask in ipconfig. Then check arp -a. Windows writes MACs with dashes.', set: { 'eth.dst': N.gwMac, 'eth.src': L.mac, 'ip.ttl': 64 },
    why: `${N.server.ip} is not inside 10.20.4.0/24, so the frame goes to the default gateway, 10.20.4.1, whose MAC is in arp -a. The source MAC is the laptop's own (Physical Address in ipconfig) and the TTL starts at 64.`,
    options: [opt(W(N.gwMac), true), opt("The web server's MAC", false, 'A MAC address only works on one link. The laptop can\'t know, or use, a MAC on another network. The router will build a new frame for the next link.'), opt('FF-FF-FF-FF-FF-FF', false, 'That\'s broadcast: every device on the LAN would get it. arp -a already knows the gateway\'s MAC.'), opt(W(N.printer.mac), false, `That's ${N.printer.ip}, the library printer.`)] });
  q('laptop', { kind: 'send', prompt: 'Every header is filled in. The network card turns you into electrical signals on the cable.', button: 'Send the frame', why: '' });

  // ---- switch
  q('switch', { prompt: 'You\'ve arrived at LIB-SW1. What does a switch read to decide where to send you?', hint: 'Switches work at layer 2.',
    why: `A layer 2 switch looks up the destination MAC in its MAC address table. It also just learned that ${C(L.mac)} lives on ${N.sw.lapPort}, because that's where you came in.`,
    options: [opt('The destination MAC address', true), opt('The destination IP address', false, 'IP addresses are layer 3: that\'s a router\'s job. A layer 2 switch doesn\'t look inside the frame.'), opt('The source MAC address', false, 'The switch uses the source MAC to learn which port the sender is on, but it forwards using the destination MAC.'), opt('The destination port (443)', false, 'Port numbers are layer 4. The switch never looks that deep.')] });
  q('switch', { kind: 'exit', exitKind: 'swport', look: 'mactable', answer: N.sw.gwPort, prompt: `Find your destination MAC (${C(N.gwMac)}) in show mac address-table. Then click that port in the room.`, hint: 'Cisco writes MACs as three groups of four, with dots. Ports: odd numbers on the top row, even below.',
    why: `${C(N.gwMac)} is on ${N.sw.gwPort}: that's where the router is plugged in.`,
    wrong: (p) => { const e = N.sw.table.find((t) => t.port === p); return e ? `${p} leads to ${C(e.mac)}, ${e.who}. Look for ${C(N.gwMac)} exactly.` : `Nothing in the MAC table is on ${p}. Look for ${C(N.gwMac)}.`; } });
  q('switch', { prompt: 'Before you go: what did the switch change in your packet?', hint: 'Think about which layer a switch works at.', set: {},
    why: 'Nothing. A switch forwards the frame exactly as it arrived: same MACs, same IPs, same TTL.',
    options: [opt('Nothing', true), opt('The destination MAC', false, 'The switch delivers the frame, it doesn\'t rewrite it.'), opt('The TTL', false, 'Only routers lower the TTL.'), opt('The source IP', false, 'Switches don\'t even read IP addresses, let alone change them.')] });

  // ---- router
  q('router', { look: 'route', prompt: `CAMPUS-R1 has removed the Ethernet frame and read your IP header. Which route is the best match for ${N.server.ip}?`, hint: 'show ip route. A /25 covers half of the last octet.',
    why: `203.0.113.128/25 only covers .128 to .255, so ${N.server.ip} isn't in it. The only match is the default route, 0.0.0.0/0 via 10.255.0.2.`,
    options: [opt('S* 0.0.0.0/0 via 10.255.0.2', true), opt('S 203.0.113.128/25 via 172.16.9.2', false, `A /25 splits the last octet in half: .128/25 covers 203.0.113.128 to .255. ${N.server.ip} is in the bottom half, so this route doesn't match.`), opt('S 10.20.0.0/16 via 10.20.255.2', false, 'That covers 10.20.x.x addresses: other campus networks.'), opt('C 10.20.4.0/24', false, 'That\'s the library network you just came from.')] });
  q('router', { kind: 'exit', exitKind: 'rport', look: 'route', answer: 'Gi0/0/1', prompt: 'The next hop is 10.255.0.2. Which interface is that on? Click it in the room.', hint: 'show ip route: 10.255.0.0/30 is directly connected on one interface.',
    why: '10.255.0.0/30 is directly connected on GigabitEthernet0/0/1, so that\'s the way to 10.255.0.2 (EDGE-R1).',
    wrong: (p) => { const f = N.r1.ifs.find((i) => i.id === p); return `${p} leads to ${f ? f.to : 'nowhere useful'}. 10.255.0.2 is in 10.255.0.0/30.`; } });
  q('router', { field: 'ip.ttl', prompt: 'Routers lower the TTL as packets pass through. What is your TTL now?', hint: 'It was 64 when you left the laptop.', set: { 'ip.ttl': 63 },
    why: 'Every router takes one off the TTL (time to live). If it ever reaches 0 the packet is thrown away, so a routing loop can\'t keep it alive for ever.',
    options: [opt('63', true), opt('64', false, 'Routers always lower it by one.'), opt('65', false, 'TTL only ever goes down.'), opt('0', false, 'At 0 the router would drop you! It goes down by one per router.')] });
  q('router', { field: 'eth.dst', look: 'rarp', prompt: 'The router builds a brand new frame for the next link. Destination MAC?', hint: 'The next hop is 10.255.0.2. Find it in show arp.', set: { 'eth.dst': N.edgeIn },
    why: `The next hop is 10.255.0.2 (EDGE-R1). show arp says its MAC is ${C(N.edgeIn)}.`,
    options: [opt(C(N.edgeIn), true), opt(C(N.gwMac), false, 'That\'s CAMPUS-R1\'s own Gi0/0/0, the interface you came in on.'), opt(C(L.mac), false, 'That\'s Sam\'s laptop. You\'re travelling away from it!'), opt(C(N.coreMac), false, 'That\'s 10.20.255.2, the campus core, the wrong direction.')] });
  q('router', { field: 'eth.src', look: 'rifs', prompt: 'And the source MAC on the new frame?', hint: 'The frame leaves through Gi0/0/1. show interfaces lists each interface\'s MAC.', set: { 'eth.src': N.r1Out },
    why: 'The source MAC is the MAC of the interface the frame leaves through, Gi0/0/1. MAC addresses change at every router hop. IP addresses don\'t.',
    options: [opt(C(N.r1Out), true), opt(C(L.mac), false, 'The laptop\'s MAC was thrown away with the old frame. MACs only last one link.'), opt(C(N.gwMac), false, 'That\'s Gi0/0/0, the interface you came in on.'), opt(C(N.edgeIn), false, 'That\'s the destination: EDGE-R1.')] });
  q('router', { kind: 'send', prompt: 'New frame built. Same IP addresses, new MACs, TTL one lower.', button: 'Forward out of Gi0/0/1', why: '' });

  // ---- edge
  q('edge', { look: 'acl', prompt: 'The access list LIBRARY-OUT checks you. Which line matches your packet first?', hint: 'Lines are checked from the top. Wildcard 0.0.255.255 means "any number in the last two octets".',
    why: 'Line 30 permits TCP from any 10.20.x.x address to any destination on port 443. The first match decides, so line 40\'s deny is never reached. You\'re allowed through.',
    options: [opt('Line 30 (permit)', true), opt('Line 10 (deny)', false, 'Line 10 only matches telnet (port 23).'), opt('Line 20 (deny)', false, 'Line 20 only matches traffic going to 192.0.2.0/24.'), opt('Line 40 (deny)', false, 'Line 40 would match too, but line 30 comes first, and the first match wins.')] });
  q('edge', { field: 'ip.src', look: 'nat', prompt: 'Now NAT. Your source address is private. What does EDGE-R1 change it to?', hint: 'show ip nat statistics shows the outside interface\'s address.', set: { 'ip.src': N.public, 'ip.ttl': 62, 'eth.src': N.edgeOut, 'eth.dst': N.ispMac },
    why: `10.x.x.x addresses are private (RFC 1918) and can't be used on the internet, so NAT swaps in the router's public address, ${N.public}. EDGE-R1 is a router too, so your TTL drops to 62 and you get new MACs for the link to the ISP.`,
    options: [opt(N.public, true), opt(L.ip, false, 'Private 10.x.x.x addresses can\'t be routed on the internet. The server could never reply.'), opt(N.server.ip, false, 'That\'s the destination, the web server.'), opt('10.255.0.2', false, 'That\'s EDGE-R1\'s inside address, also private.')] });
  q('edge', { field: 'tcp.src', look: 'nat', prompt: 'Lots of devices share that one public address. Which public source port should your conversation get?', hint: 'show ip nat translations: which ports are already in use?', set: { 'tcp.src': N.natPort },
    why: `PAT (NAT overload) gives each conversation its own public port, so replies can be matched back. ${N.sport} and ${N.natTaken[1]}–${N.natTaken[3]} are taken, so you get ${N.natPort}.`,
    options: [opt(String(N.natPort), true), opt(String(N.sport), false, `Normally NAT would keep your port, but ${N.public}:${N.sport} is already used by 10.20.6.88. Two conversations can't share one public address and port.`), opt(String(N.natTaken[2]), false, 'That port is already in the translation table.'), opt('443', false, '443 is the server\'s port. Your end needs a free port of its own.')] });
  q('edge', { kind: 'send', prompt: 'Allowed, translated, re-framed. Next stop: the ISP.', button: 'Out to the internet', why: '' });

  // ---- internet
  q('internet', { field: 'ip.ttl', look: 'traceroute', prompt: 'You left EDGE-R1 with a TTL of 62, then passed through the eight internet routers on the traceroute. What is your TTL now?', hint: 'Count the routers before the server on the traceroute.', set: { 'ip.ttl': N.ttl.server },
    why: '62 minus 8 routers = 54. Traceroute works by sending packets with TTL 1, 2, 3… and listening for each router\'s "time exceeded" message.',
    options: [opt('54', true), opt('62', false, 'Every router lowers it by one, internet routers included.'), opt('70', false, 'TTL never goes up.'), opt('8', false, 'That\'s how many routers you passed, not what\'s left.')] });

  // ---- server
  q('server', { kind: 'exit', exitKind: 'door', look: 'ss', answer: '443', prompt: 'Your destination MAC and IP match this server, so it keeps you. Which door leads to the web service? Click it.', hint: 'ss -tlnp lists the ports that programs are listening on.',
    why: 'nginx is listening on 443, so the operating system hands your data to nginx. It decrypts the TLS and reads: GET /timetable.',
    wrong: (p) => ({ 80: 'nginx listens on 80, but only to redirect people to HTTPS. Sam\'s request was sent to 443.', 22: 'Port 22 is sshd, for remote logins.', 3306: 'MySQL only listens on 127.0.0.1, so nothing outside the server can reach it.', 6379: 'Redis only listens on 127.0.0.1.' })[p] || `Nothing is listening on port ${p}. The server would send back a TCP reset.` });
  q('server', { field: 'reply.dst', prompt: 'nginx sends the timetable back. What is the destination IP of the reply?', hint: 'Which source address did the server actually see?', set: { 'reply.dst': N.public },
    why: `The server only ever saw ${N.public}, the NAT address. EDGE-R1 remembers the translation and changes it back to ${L.ip} on the way in.`,
    options: [opt(N.public, true), opt(L.ip, false, 'The server never saw Sam\'s private address. NAT replaced it.'), opt(N.server.ip, false, 'That\'s the server itself: it\'s the reply\'s source.'), opt(L.gw, false, 'That\'s the library gateway, which is private too.')] });
  q('server', { field: 'reply.dport', prompt: 'And the destination port of the reply?', hint: 'Source and destination swap round for the reply.', set: { 'reply.dport': N.natPort },
    why: `Replies swap source and destination. The server saw source port ${N.natPort}, so the reply goes to ${N.natPort}, and EDGE-R1 maps it back to ${L.ip}:${N.sport}.`,
    options: [opt(String(N.natPort), true), opt(String(N.sport), false, 'That\'s Sam\'s original port, but the server only saw the translated port.'), opt('443', false, '443 is now the reply\'s source port.'), opt('80', false, 'Nothing in this conversation used port 80.')] });
  q('server', { kind: 'send', prompt: 'The timetable is ready to go back the way you came.', button: 'Send the reply to Sam', why: '' });
  let n = 0; Q.forEach((qq, i) => { qq.i = i; qq.kind = qq.kind || 'choice'; if (qq.kind !== 'send') qq.n = ++n; });
  Q.total = n;
  return Q;
}

// the journey table on the last screen: header values as the packet left each place
export function journey(N) {
  const C = macCisco;
  return {
    cols: ['Leaving laptop', 'After LIB-SW1', 'After CAMPUS-R1', 'After EDGE-R1', 'At the server'],
    rows: [
      ['Destination MAC', [C(N.gwMac), C(N.gwMac), C(N.edgeIn), C(N.ispMac), C(N.server.mac)]],
      ['Source MAC', [C(N.laptop.mac), C(N.laptop.mac), C(N.r1Out), C(N.edgeOut), C(N.lastHop)]],
      ['Source IP', [N.laptop.ip, N.laptop.ip, N.laptop.ip, N.public, N.public]],
      ['Destination IP', [N.server.ip, N.server.ip, N.server.ip, N.server.ip, N.server.ip]],
      ['TTL', ['64', '64', '63', '62', '54']],
      ['Source port', [String(N.sport), String(N.sport), String(N.sport), String(N.natPort), String(N.natPort)]],
      ['Destination port', ['443', '443', '443', '443', '443']],
    ],
  };
}

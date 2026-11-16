using System;
using TMPro;
using UnityEngine;

namespace IglooCore
{
    /// <summary>Updates a TMP text from a function every frame.</summary>
    public sealed class IglooLiveText : MonoBehaviour
    {
        public Func<string> text;
        public Func<Color> colour;
        TextMeshProUGUI _t;
        string _last;

        void Awake() => _t = GetComponent<TextMeshProUGUI>();

        void Update()
        {
            if (_t == null) return;
            if (text != null)
            {
                var s = text();
                if (s != _last) { _last = s; _t.text = s; }
            }
            if (colour != null) _t.color = colour();
        }
    }
}

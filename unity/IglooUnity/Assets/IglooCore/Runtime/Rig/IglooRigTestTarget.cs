using UnityEngine;

namespace IglooCore
{
    /// <summary>Test-scene helper: a clickable that changes colour each click so you can see clicks land.</summary>
    [RequireComponent(typeof(IglooClickable))]
    public sealed class IglooRigTestTarget : MonoBehaviour
    {
        public Color[] colours = { new Color(0.2f, 0.5f, 0.9f), new Color(0.95f, 0.55f, 0.1f), new Color(0.2f, 0.8f, 0.35f) };
        int _i;
        Renderer _renderer;
        MaterialPropertyBlock _block;

        void Awake()
        {
            _renderer = GetComponentInChildren<Renderer>();
            _block = new MaterialPropertyBlock();
            Apply();
            GetComponent<IglooClickable>().onClick.AddListener(() =>
            {
                _i = (_i + 1) % colours.Length;
                Apply();
                Debug.Log($"Clicked {name}");
            });
        }

        void Apply()
        {
            if (_renderer == null) return;
            _block.SetColor("_BaseColor", colours[_i]);
            _renderer.SetPropertyBlock(_block);
        }
    }
}
